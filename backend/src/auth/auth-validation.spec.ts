import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as request from "supertest";
import { configure } from "../bootstrap";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";

describe("Auth HTTP validation with production configuration", () => {
  let app: INestApplication;
  const service = {
    register: jest.fn().mockResolvedValue({ access_token: "test" }),
    login: jest.fn().mockResolvedValue({ access_token: "test" }),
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
