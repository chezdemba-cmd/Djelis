import { ServiceUnavailableException } from "@nestjs/common";
import { GatewayVerificationService } from "./gateway-verification.service";

describe("Provider payment verification", () => {
  const service = new GatewayVerificationService();
  const previous = { ...process.env };
  let fetchMock: jest.SpyInstance;
  const respond = (data: any, ok = true) =>
    fetchMock.mockResolvedValue({ ok, json: async () => data });
  beforeEach(() => {
    process.env.CINETPAY_API_KEY = "test-api-key";
    process.env.CINETPAY_SITE_ID = "test-site";
    process.env.WAVE_API_KEY = "test-wave-api";
    fetchMock = jest.spyOn(global, "fetch");
  });
  afterEach(() => {
    fetchMock.mockRestore();
    process.env = { ...previous };
  });

  it("checks CinetPay using server credentials and our transaction ID", async () => {
    respond({
      code: "00",
      data: { status: "ACCEPTED", amount: "1000", currency: "XOF" },
    });
    await expect(
      service.verify("cinetpay", "payment-id")
    ).resolves.toMatchObject({
      status: "succeeded",
      amount: "1000",
      currency: "XOF",
      transactionId: "payment-id",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api-checkout.cinetpay.com/v2/payment/check",
      expect.objectContaining({
        method: "POST",
        redirect: "error",
        body: JSON.stringify({
          apikey: "test-api-key",
          site_id: "test-site",
          transaction_id: "payment-id",
        }),
      })
    );
  });
  it.each([
    [
      {
        code: "600",
        data: { status: "REFUSED", amount: "1000", currency: "XOF" },
      },
      "failed",
    ],
    [{ code: "662", data: { status: "WAITING_FOR_CUSTOMER" } }, "pending"],
  ])(
    "distinguishes final refusal from an intermediate response",
    async (data, status) => {
      respond(data);
      await expect(
        service.verify("cinetpay", "payment-id")
      ).resolves.toHaveProperty("status", status);
    }
  );
  it.each([
    { code: "609", message: "AUTH_NOT_FOUND" },
    { code: "00", data: { status: "UNKNOWN" } },
    { code: "600", data: { status: "ACCEPTED" } },
    { code: "00", data: { status: "ACCEPTED", cpm_trans_id: "other" } },
  ])(
    "rejects malformed, inconsistent or unrelated provider results",
    async (data) => {
      respond(data);
      await expect(
        service.verify("cinetpay", "payment-id")
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    }
  );
  it.each(["network", "http", "json"])(
    "fails closed on %s errors",
    async (kind) => {
      if (kind === "network") fetchMock.mockRejectedValue(new Error("timeout"));
      if (kind === "http") respond({}, false);
      if (kind === "json")
        fetchMock.mockResolvedValue({
          ok: true,
          json: async () => {
            throw new Error("invalid");
          },
        });
      await expect(
        service.verify("cinetpay", "payment-id")
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    }
  );
  it("does not call the provider when credentials are missing", async () => {
    delete process.env.CINETPAY_API_KEY;
    await expect(
      service.verify("cinetpay", "payment-id")
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("verifies a Wave checkout and its merchant reference", async () => {
    respond({
      id: "cos-123",
      checkout_status: "complete",
      payment_status: "succeeded",
      amount: "1000",
      currency: "XOF",
      client_reference: "payment-id",
    });
    await expect(service.verify("wave", "cos-123")).resolves.toMatchObject({
      status: "succeeded",
      clientReference: "payment-id",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.wave.com/v1/checkout/sessions/cos-123",
      expect.objectContaining({
        headers: { Authorization: "Bearer test-wave-api" },
      })
    );
  });
  it("keeps an open Wave checkout pending after a failed payment attempt", async () => {
    respond({
      id: "cos-123",
      checkout_status: "open",
      payment_status: "failed",
      client_reference: "payment-id",
    });
    await expect(service.verify("wave", "cos-123")).resolves.toHaveProperty(
      "status",
      "pending"
    );
  });
  it("does not accept another Wave checkout ID", async () => {
    respond({
      id: "cos-other",
      checkout_status: "complete",
      payment_status: "succeeded",
      client_reference: "payment-id",
    });
    await expect(service.verify("wave", "cos-123")).rejects.toBeInstanceOf(
      ServiceUnavailableException
    );
  });
});
