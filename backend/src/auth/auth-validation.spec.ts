import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { RedisThrottlerStorage } from "../common/redis-throttler.storage";
import * as request from "supertest";
import { configure } from "../bootstrap";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";

describe("Auth HTTP sans Redis", () => {
  it("renvoie 429 aux tentatives de connexion et d’OTP excédentaires", async () => {
    const redis = { pttl: jest.fn().mockRejectedValue(new Error("offline")) };
    const service = { login: jest.fn(), requestOtp: jest.fn() };
    const module = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot({
          throttlers: [{ ttl: 60000, limit: 100 }],
          storage: new RedisThrottlerStorage(redis as any),
        }),
      ],
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: service },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
      ],
    }).compile();
    const app = module.createNestApplication();
    configure(app);
    await app.init();
    try {
      const post = (path: string) =>
        request(app.getHttpServer()).post(`/api/v1/auth/${path}`);
      const login = () =>
        post("login").send({ email: "a@example.org", password: "password123" });
      const otp = () => post("otp/request").send({ phone: "+221770000000" });
      for (let i = 0; i < 10; i++) await login().expect(200);
      await login().expect(429).expect("Retry-After", /^\d+$/);
      for (let i = 0; i < 3; i++) await otp().expect(200);
      await otp().expect(429);
      expect(service.login).toHaveBeenCalledTimes(10);
      expect(service.requestOtp).toHaveBeenCalledTimes(3);
    } finally {
      await app.close();
    }
  });
});

describe("Auth HTTP validation with production configuration", () => {
  let app: INestApplication;
  const service = {
    register: jest.fn().mockResolvedValue({ access_token: "test" }),
    login: jest.fn().mockResolvedValue({ access_token: "test" }),
    forgotPassword: jest.fn().mockResolvedValue({ success: true }),
    resetPassword: jest.fn().mockResolvedValue({ success: true }),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: service }],
    }).compile();
    app = module.createNestApplication();
    configure(app);
    await app.init();
  });
  beforeEach(() => jest.clearAllMocks());
  afterAll(async () => app?.close());

  describe.each(["register", "register/email", "register/phone", "login"])(
    "/%s",
    (route) => {
      it.each([
        { email: "invalid", password: "password123" },
        { phone: "not-a-phone", password: "password123" },
        {
          email: "user@example.com",
          password: "password123",
          role: "SUPERADMIN",
        },
        {
          email: "user@example.com",
          password: "password123",
          deviceUuid: { injected: true },
        },
      ])(
        "rejects malformed or unexpected fields before invoking the service",
        async (body) => {
          await request(app.getHttpServer())
            .post(`/api/v1/auth/${route}`)
            .send(body)
            .expect(400);
          expect(service.register).not.toHaveBeenCalled();
          expect(service.login).not.toHaveBeenCalled();
        }
      );

      it("preserves valid body device fields", async () => {
        const body = {
          email: "user@example.com",
          password: "password123",
          deviceUuid: "device-123",
          deviceName: "Phone",
          os: "Android",
        };
        await request(app.getHttpServer())
          .post(`/api/v1/auth/${route}`)
          .send(body)
          .expect(route === "login" ? 200 : 201);
        const handler = route === "login" ? service.login : service.register;
        expect(handler).toHaveBeenCalledWith(expect.objectContaining(body), {
          uuid: "device-123",
          name: "Phone",
          os: "Android",
        });
      });
    }
  );

  it.each(["register", "register/email", "register/phone"])(
    "/%s rejects short passwords",
    async (route) => {
      await request(app.getHttpServer())
        .post(`/api/v1/auth/${route}`)
        .send({ email: "user@example.com", password: "short" })
        .expect(400);
      expect(service.register).not.toHaveBeenCalled();
    }
  );

  it.each([
    ["forgot-password", { email: "invalid" }],
    ["forgot-password", { email: { address: "person@example.org" } }],
    ["forgot-password", { email: "person@example.org", userId: "other" }],
    ["reset-password", { token: "invalid", new_password: "password123" }],
    ["reset-password", { token: "a".repeat(64), new_password: "short" }],
    ["reset-password", { token: "a".repeat(64), new_password: 12345678 }],
  ])("rejects malformed %s requests", async (route, body) => {
    await request(app.getHttpServer())
      .post("/api/v1/auth/" + route)
      .send(body)
      .expect(400);
    expect(service.forgotPassword).not.toHaveBeenCalled();
    expect(service.resetPassword).not.toHaveBeenCalled();
  });

  it("accepts the recovery and reset forms", async () => {
    await request(app.getHttpServer())
      .post("/api/v1/auth/forgot-password")
      .send({ email: " person@example.org " })
      .expect(200);
    expect(service.forgotPassword).toHaveBeenCalledWith("person@example.org");
    const token = "b".repeat(64);
    await request(app.getHttpServer())
      .post("/api/v1/auth/reset-password")
      .send({ token, new_password: "password123" })
      .expect(200);
    expect(service.resetPassword).toHaveBeenCalledWith(token, "password123");
  });

  it("retains header-based device identification", async () => {
    await request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .set("x-device-uuid", "header-device")
      .set("x-device-name", "TV")
      .set("x-device-os", "Android TV")
      .send({ email: "user@example.com", password: "password123" })
      .expect(200);
    expect(service.login).toHaveBeenCalledWith(expect.anything(), {
      uuid: "header-device",
      name: "TV",
      os: "Android TV",
    });
  });
});
