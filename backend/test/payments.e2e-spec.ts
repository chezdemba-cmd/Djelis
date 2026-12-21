import { createHmac } from "crypto";
import { PrismaService } from "../src/prisma.service";
import { PaymentsService } from "../src/payments/payments.service";
import { GatewayVerificationService } from "../src/payments/gateway-verification.service";
import { buildCinetpaySignedPayload } from "../src/payments/webhook-signature";

describe("PostgreSQL payment activation", () => {
  const prisma = new PrismaService();
  const previous = { ...process.env };
  const secret = "local-webhook-test";
  const verification = new GatewayVerificationService();
  const service = new PaymentsService(prisma, verification);

  beforeAll(() => {
    process.env.CINETPAY_SECRET = secret;
    process.env.CINETPAY_SITE_ID = "test-site";
    process.env.WAVE_WEBHOOK_SECRET = secret;
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });
  afterAll(async () => {
    process.env = previous;
    await prisma.$disconnect();
  });

  function notify(gateway: string, id: string) {
    const sign = (raw: string) =>
      createHmac("sha256", secret).update(raw).digest("hex");
    if (gateway === "wave") {
      const ts = Math.floor(Date.now() / 1000);
      const body = {
        type: "checkout.session.completed",
        data: { id: "cos-" + id, client_reference: id },
      };
      const raw = JSON.stringify(body);
      return service.handleWebhook(
        gateway,
        { "wave-signature": `t=${ts},v1=${sign(ts + raw)}` },
        body,
        raw
      );
    }
    const body = {
      cpm_site_id: "test-site",
      cpm_trans_id: id,
      cpm_amount: "1000",
      cpm_currency: "XOF",
    };
    return service.handleWebhook(
      gateway,
      { "x-token": sign(buildCinetpaySignedPayload(body)) },
      body,
      JSON.stringify(body)
    );
  }

  it.each(["wave", "cinetpay"])(
    "grants one subscription across two concurrent %s callbacks and none on refusal",
    async (gateway) => {
      const user = await prisma.user.create({
        data: { passwordHash: "disabled-test-user" },
      });
      const plan = await prisma.plan.create({
        data: { name: "Test", durationDays: 30, priceFcfa: 1000, priceEuro: 2 },
      });
      const data = {
        userId: user.id,
        planId: plan.id,
        amount: 1000,
        currency: "XOF",
        gateway,
      };
      const count = () =>
        prisma.subscription.count({ where: { userId: user.id } });
      try {
        const denied = await prisma.payment.create({ data });
        const verify = jest.spyOn(verification, "verify");
        verify.mockImplementationOnce(async (_, transactionId) => ({
          status: "failed" as const,
          transactionId,
          clientReference: denied.id,
          amount: 1000,
          currency: "XOF",
        }));
        await expect(notify(gateway, denied.id)).resolves.toMatchObject({
          status: "failed",
        });
        expect(await count()).toBe(0);

        const payment = await prisma.payment.create({ data });
        // Both callbacks must have read PENDING before either can start the transaction.
        let release!: () => void;
        const ready = new Promise<void>((resolve) => {
          release = resolve;
        });
        let waiting = 0;
        verify.mockImplementation(async (_, transactionId) => {
          if (++waiting === 2) release();
          await ready;
          return {
            status: "succeeded" as const,
            transactionId,
            clientReference: payment.id,
            amount: 1000,
            currency: "XOF",
          };
        });
        const results = await Promise.all([
          notify(gateway, payment.id),
          notify(gateway, payment.id),
        ]);
        expect(
          results.filter((r) => "duplicate" in r && r.duplicate)
        ).toHaveLength(1);
        await expect(notify(gateway, payment.id)).resolves.toEqual({
          status: "success",
          duplicate: true,
        });
        expect(await count()).toBe(1);
        const saved = await prisma.payment.findUniqueOrThrow({
          where: { id: payment.id },
        });
        expect(saved.subscriptionId).toBeTruthy();
      } finally {
        await prisma.payment.deleteMany({ where: { userId: user.id } });
        await prisma.subscription.deleteMany({ where: { userId: user.id } });
        await prisma.plan.delete({ where: { id: plan.id } });
        await prisma.user.delete({ where: { id: user.id } });
      }
    }
  );
});
