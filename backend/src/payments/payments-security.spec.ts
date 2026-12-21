import * as crypto from "crypto";
import { PaymentStatus, Prisma } from "@prisma/client";
import { PaymentsService } from "./payments.service";
import { GatewayVerificationService } from "./gateway-verification.service";
import { buildCinetpaySignedPayload } from "./webhook-signature";

describe("Payment activation security", () => {
  const previous = { ...process.env };
  const paymentId = "11111111-1111-4111-8111-111111111111";
  let payment: any;
  let prisma: any;
  let tx: any;
  let service: PaymentsService;
  let fetchMock: jest.SpyInstance;
  let subscriptions: any[];
  let rentalExpirations: Date[];

  // A serialized transaction double with rollback makes both callbacks see
  // PENDING before the claim, and checks that only the winner grants access.
  // The equivalent PostgreSQL race is covered in payments.e2e-spec.ts.
  beforeEach(() => {
    process.env.CINETPAY_SECRET = "test-secret";
    process.env.CINETPAY_SITE_ID = "test-site";
    process.env.CINETPAY_API_KEY = "test-key";
    process.env.WAVE_WEBHOOK_SECRET = "test-wave-secret";
    process.env.WAVE_API_KEY = "test-wave-key";
    delete process.env.ENABLE_PAYMENT_SIMULATION;
    payment = {
      id: paymentId,
      gateway: "cinetpay",
      status: PaymentStatus.PENDING,
      userId: "user-id",
      planId: 1,
      rentalId: null,
      gatewayTransactionId: null,
      amount: new Prisma.Decimal("1000"),
      currency: "XOF",
    };
    subscriptions = [];
    rentalExpirations = [];
    tx = {
      payment: {
        updateMany: jest.fn(async ({ where, data }) => {
          if (
            Object.entries(where).some(([key, value]) => payment[key] !== value)
          )
            return { count: 0 };
          Object.assign(payment, data);
          return { count: 1 };
        }),
        findUnique: jest.fn(async () => ({ ...payment })),
        update: jest.fn(async ({ data }) => Object.assign(payment, data)),
      },
      plan: { findUnique: jest.fn(async () => ({ durationDays: 30 })) },
      subscription: {
        create: jest.fn(async ({ data }) => {
          const subscription = {
            ...data,
            id: `subscription-${subscriptions.length + 1}`,
          };
          subscriptions.push(subscription);
          return subscription;
        }),
      },
      rental: {
        update: jest.fn(async ({ data }) => {
          rentalExpirations.push(data.expiresAt);
        }),
      },
    };
    let queue = Promise.resolve();
    prisma = {
      payment: {
        findFirst: jest.fn(async ({ where }) =>
          Object.entries(where).every(([key, value]) => payment[key] === value)
            ? { ...payment }
            : null
        ),
        create: jest.fn(async () => payment),
        update: jest.fn(async ({ data }) => Object.assign(payment, data)),
      },
      plan: {
        findUnique: jest.fn(async () => ({
          id: 1,
          isActive: true,
          name: "Plan",
          priceFcfa: 1000,
        })),
      },
      $transaction: jest.fn((fn) => {
        const result = queue.then(async () => {
          const snapshot = { ...payment };
          const subCount = subscriptions.length;
          const rentalCount = rentalExpirations.length;
          try {
            return await fn(tx);
          } catch (error) {
            payment = snapshot;
            subscriptions.length = subCount;
            rentalExpirations.length = rentalCount;
            throw error;
          }
        });
        queue = result.then(
          () => undefined,
          () => undefined
        );
        return result;
      }),
    };
    fetchMock = jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        code: "00",
        data: { status: "ACCEPTED", amount: "1000", currency: "XOF" },
      }),
    } as Response);
    service = new PaymentsService(prisma, new GatewayVerificationService());
  });
  afterEach(() => {
    fetchMock.mockRestore();
    process.env = { ...previous };
  });

  function cinetpay(
    extra: Record<string, unknown> = {},
    headerOverride?: string
  ) {
    const body = {
      cpm_site_id: "test-site",
      cpm_trans_id: paymentId,
      cpm_amount: "1000",
      cpm_currency: "XOF",
      status: "ACCEPTED",
      ...extra,
    };
    const signature = crypto
      .createHmac("sha256", "test-secret")
      .update(buildCinetpaySignedPayload(body))
      .digest("hex");
    return service.handleWebhook(
      "cinetpay",
      { "x-token": headerOverride ?? signature },
      body,
      JSON.stringify(body)
    );
  }
  function wave(extra: Record<string, unknown> = {}) {
    const body = {
      type: "checkout.session.completed",
      data: { id: "cos-checkout", client_reference: paymentId },
      ...extra,
    };
    const raw = JSON.stringify(body);
    const ts = Math.floor(Date.now() / 1000);
    const signature = crypto
      .createHmac("sha256", "test-wave-secret")
      .update(`${ts}${raw}`)
      .digest("hex");
    return service.handleWebhook(
      "wave",
      { "wave-signature": `t=${ts},v1=${signature}` },
      body,
      raw
    );
  }

  it.each(["wave", "cinetpay"])(
    "refuses a simulated %s checkout in production",
    async (gateway) => {
      process.env.NODE_ENV = "production";
      process.env.ENABLE_PAYMENT_SIMULATION = "true";
      await expect(
        service.createTransaction("user", 1, gateway)
      ).rejects.toThrow("Simulation");
      await expect(
        service.createRental("user", "film", gateway)
      ).rejects.toThrow("Simulation");
      expect(prisma.payment.create).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  it.each(["wave", "cinetpay"])(
    "refuses %s without callback verification",
    async (gateway) => {
      delete process.env.WAVE_WEBHOOK_SECRET;
      delete process.env.CINETPAY_SECRET;
      await expect(
        service.createTransaction("user", 1, gateway)
      ).rejects.toThrow("indisponible");
      expect(prisma.payment.create).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  it("rejects invalid signatures without touching the database or provider", async () => {
    await expect(cinetpay({}, "invalid")).rejects.toThrow();
    expect(prisma.payment.findFirst).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("ignores a forged ACCEPTED status when the provider refuses payment", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        code: "600",
        data: { status: "REFUSED", amount: "1000", currency: "XOF" },
      }),
    });
    await expect(cinetpay()).resolves.toEqual({ status: "failed" });
    expect(subscriptions).toHaveLength(0);
    expect(payment.status).toBe(PaymentStatus.FAILED);
  });
  it("uses provider success even when the unsigned webhook status says FAILED", async () => {
    await expect(cinetpay({ status: "FAILED" })).resolves.toHaveProperty(
      "status",
      "success"
    );
    expect(subscriptions).toHaveLength(1);
  });
  it.each([
    { amount: "1", currency: "XOF" },
    { amount: "1000", currency: "EUR" },
    { amount: null, currency: "XOF" },
    { amount: "NaN", currency: "XOF" },
  ])(
    "rejects an incorrect verified amount/currency without consuming payment",
    async (data) => {
      fetchMock.mockResolvedValue({
        ok: true,
        json: async () => ({
          code: "00",
          data: { status: "ACCEPTED", ...data },
        }),
      });
      await expect(cinetpay()).rejects.toThrow();
      expect(payment.status).toBe(PaymentStatus.PENDING);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    }
  );
  it("rejects the wrong gateway even with a valid signature", async () => {
    payment.gateway = "wave";
    await expect(cinetpay()).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("rejects a webhook for another merchant site", async () => {
    await expect(cinetpay({ cpm_site_id: "other-site" })).rejects.toThrow();
    expect(prisma.payment.findFirst).not.toHaveBeenCalled();
  });
  it("keeps intermediate status pending", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        code: "662",
        data: { status: "WAITING_FOR_CUSTOMER" },
      }),
    });
    await expect(cinetpay()).resolves.toEqual({ status: "pending" });
    expect(payment.status).toBe(PaymentStatus.PENDING);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it("keeps payment retryable when the provider is unavailable", async () => {
    fetchMock.mockRejectedValue(new Error("timeout"));
    await expect(cinetpay()).rejects.toThrow();
    expect(payment.status).toBe(PaymentStatus.PENDING);
  });
  it("activates only once for simultaneous notifications that both read PENDING", async () => {
    const results = await Promise.all([cinetpay(), cinetpay()]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(tx.payment.updateMany).toHaveBeenCalledTimes(2);
    expect(subscriptions).toHaveLength(1);
    expect(
      results.filter((result) => "duplicate" in result && result.duplicate)
    ).toHaveLength(1);
    expect(payment.subscriptionId).toBe(subscriptions[0].id);
  });
  it("acquits a retry after successful activation without another provider call", async () => {
    await cinetpay();
    fetchMock.mockClear();
    await expect(cinetpay({ status: "REFUSED" })).resolves.toEqual({
      status: "success",
      duplicate: true,
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(subscriptions).toHaveLength(1);
  });
  it("rolls back a failed entitlement write so a retry can succeed", async () => {
    tx.subscription.create.mockRejectedValueOnce(new Error("database error"));
    await expect(cinetpay()).rejects.toThrow("database error");
    expect(payment.status).toBe(PaymentStatus.PENDING);
    await expect(cinetpay()).resolves.toHaveProperty("status", "success");
    expect(subscriptions).toHaveLength(1);
  });
  it("activates a rental only once under concurrent notifications", async () => {
    payment.rentalId = "rental-id";
    payment.planId = null;
    await Promise.all([cinetpay(), cinetpay()]);
    expect(rentalExpirations).toHaveLength(1);
    expect(rentalExpirations[0].getTime()).toBeGreaterThan(Date.now());
    expect(subscriptions).toHaveLength(0);
  });
  it("processes the documented nested Wave event", async () => {
    payment.gateway = "wave";
    payment.gatewayTransactionId = "cos-checkout";
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "cos-checkout",
        client_reference: paymentId,
        amount: "1000",
        currency: "XOF",
        payment_status: "succeeded",
        checkout_status: "complete",
      }),
    });
    await expect(wave()).resolves.toHaveProperty("status", "success");
    expect(subscriptions).toHaveLength(1);
  });
  it("does not trust a provider checkout with another merchant reference", async () => {
    payment.gateway = "wave";
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "cos-checkout",
        client_reference: "other-payment",
        amount: "1000",
        currency: "XOF",
        payment_status: "succeeded",
        checkout_status: "complete",
      }),
    });
    await expect(wave()).rejects.toThrow();
    expect(payment.status).toBe(PaymentStatus.PENDING);
  });
  it("rejects another Wave checkout for an already bound payment", async () => {
    payment.gateway = "wave";
    payment.gatewayTransactionId = "cos-other";
    await expect(wave()).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it.each(["cinetpay", "wave"])(
    "requires an HTTPS checkout link for %s",
    async (gateway) => {
      const url = "http://example.org/checkout";
      fetchMock.mockResolvedValue({
        ok: true,
        json: async () => ({
          id: "cos-test",
          wave_launch_url: url,
          data: { payment_url: url },
        }),
      });
      await expect(
        service.createTransaction("user", 1, gateway)
      ).rejects.toMatchObject({ status: 503 });
      expect(fetchMock.mock.calls[0][1].redirect).toBe("error");
    }
  );

  it("creates Wave sessions with client_reference and persists their ID", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "cos-created",
        wave_launch_url: "https://pay.wave.com/c/cos-created",
      }),
    });
    await service.createTransaction("user-id", 1, "wave");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toHaveProperty(
      "client_reference",
      paymentId
    );
    expect(payment.gatewayTransactionId).toBe("cos-created");
  });
});
