import { createTransport } from "nodemailer";
import { EmailService } from "./email.service";
import { SmsService } from "./sms.service";

jest.mock("nodemailer", () => ({ createTransport: jest.fn() }));

describe("EmailService par SMTP", () => {
  const previous = process.env;
  const smtp = { sendMail: jest.fn(), verify: jest.fn() };
  const message = { to: "u@example.org", subject: "s", html: "<p/>" };

  beforeEach(() => {
    jest.resetAllMocks();
    (createTransport as jest.Mock).mockReturnValue(smtp);
    process.env = {
      ...previous,
      SMTP_USER: "contact@example.org",
      SMTP_PASSWORD: "abcd efgh ijkl mnop",
    };
    for (const key of ["SMTP_HOST", "SMTP_PORT", "EMAIL_FROM"])
      delete process.env[key];
  });
  afterAll(() => {
    process.env = previous;
  });

  it("envoie par Gmail, chiffré, depuis l'adresse du compte", async () => {
    smtp.sendMail.mockResolvedValue({});
    const service = new EmailService();
    expect(service.isConfigured()).toBe(true);
    await expect(service.send(message)).resolves.toEqual({ delivered: true });
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        requireTLS: true,
        auth: { user: "contact@example.org", pass: "abcdefghijklmnop" },
      })
    );
    expect(smtp.sendMail.mock.calls[0][0]).toMatchObject({
      from: { name: "Djeli'S", address: "contact@example.org" },
      to: "u@example.org",
    });
    expect(service.status()).toBe("up");
    expect(smtp.verify).not.toHaveBeenCalled();
  });

  it("signale un mot de passe révoqué, pas une adresse refusée", async () => {
    const service = new EmailService();
    smtp.verify.mockRejectedValue({ code: "EAUTH", responseCode: 535 });
    expect(service.status()).toBe("unknown");
    await new Promise(setImmediate);
    expect(service.status()).toBe("down");
    expect(smtp.verify).toHaveBeenCalledTimes(1);

    const other = new EmailService();
    smtp.sendMail.mockResolvedValueOnce({});
    await other.send(message);
    smtp.sendMail.mockRejectedValueOnce({ code: "EENVELOPE" });
    await expect(other.send(message)).resolves.toMatchObject({
      delivered: false,
    });
    expect(other.status()).toBe("up");
  });
});

describe("EmailService", () => {
  const OLD_ENV = process.env;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    process.env = { ...OLD_ENV };
    fetchMock = jest.fn();
    (global as any).fetch = fetchMock;
  });
  afterAll(() => {
    process.env = OLD_ENV;
  });

  it("journalise sans appeler Resend quand non configuré", async () => {
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
    const svc = new EmailService();
    const res = await svc.sendPasswordReset(
      "u@x.com",
      "https://x/reset?token=t"
    );
    expect(res).toEqual({ delivered: false, fallback: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("appelle l'API Resend avec le bon payload quand configuré", async () => {
    process.env.RESEND_API_KEY = "re_test";
    process.env.EMAIL_FROM = "Djeli'S <no-reply@djelis.com>";
    fetchMock.mockResolvedValue({ ok: true });
    const svc = new EmailService();

    const res = await svc.sendPasswordReset(
      "u@x.com",
      "https://x/reset?token=t"
    );

    expect(res).toEqual({ delivered: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(opts.headers.Authorization).toBe("Bearer re_test");
    const body = JSON.parse(opts.body);
    expect(body.from).toBe("Djeli'S <no-reply@djelis.com>");
    expect(body.to).toEqual(["u@x.com"]);
    expect(body.html).toContain("https://x/reset?token=t");
  });

  it("renvoie une erreur si Resend répond non-2xx", async () => {
    process.env.RESEND_API_KEY = "re_test";
    process.env.EMAIL_FROM = "a@b.c";
    fetchMock.mockResolvedValue({
      ok: false,
      status: 422,
      text: async () => "invalid",
    });
    const svc = new EmailService();
    const res = await svc.send({ to: "u@x.com", subject: "s", html: "<p/>" });
    expect(res.delivered).toBe(false);
    expect(res.error).toBe("resend_422");
  });
});

describe("SmsService", () => {
  const OLD_ENV = process.env;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    process.env = { ...OLD_ENV };
    fetchMock = jest.fn();
    (global as any).fetch = fetchMock;
  });
  afterAll(() => {
    process.env = OLD_ENV;
  });

  it("journalise sans appeler Twilio quand non configuré", async () => {
    delete process.env.TWILIO_ACCOUNT_SID;
    const svc = new SmsService();
    const res = await svc.sendOtp("+221770000000", "123456");
    expect(res).toEqual({ delivered: false, fallback: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("poste sur l'endpoint Messages avec auth Basic et corps form", async () => {
    process.env.TWILIO_ACCOUNT_SID = "AC123";
    process.env.TWILIO_AUTH_TOKEN = "tok";
    process.env.TWILIO_FROM = "+15550000000";
    fetchMock.mockResolvedValue({ ok: true });
    const svc = new SmsService();

    const res = await svc.sendOtp("+221770000000", "123456");

    expect(res).toEqual({ delivered: true });
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json"
    );
    expect(opts.headers.Authorization).toBe(
      `Basic ${Buffer.from("AC123:tok").toString("base64")}`
    );
    const params = new URLSearchParams(opts.body);
    expect(params.get("To")).toBe("+221770000000");
    expect(params.get("From")).toBe("+15550000000");
    expect(params.get("Body")).toContain("123456");
  });
});
