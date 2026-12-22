import { Controller, Get, INestApplication, Post } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import { Throttle, ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import * as request from "supertest";
import { configure } from "../bootstrap";
import { clientAddress, throttleTracker } from "./throttle-tracker";

@Controller()
class ProbeController {
  @Post("auth/login")
  @Throttle({ default: { limit: 2, ttl: 60000 } })
  login() {
    return {};
  }
  @Post("auth/refresh")
  @Throttle({ default: { limit: 2, ttl: 60000 } })
  refresh() {
    return {};
  }
  @Get("profiles")
  @Throttle({ default: { limit: 2, ttl: 60000 } })
  profiles() {
    return {};
  }
}

describe("quotas par visiteur", () => {
  const env = process.env;
  const jwt = new JwtService({});
  let app: INestApplication;

  beforeEach(async () => {
    process.env = {
      ...env,
      JWT_SECRET: "acces",
      JWT_REFRESH_SECRET: "refresh",
    };
    const module = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot({
          throttlers: [{ ttl: 60000, limit: 100 }],
          getTracker: throttleTracker,
        }),
      ],
      controllers: [ProbeController],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    }).compile();
    app = module.createNestApplication();
    configure(app);
    await app.init();
  });
  afterEach(async () => {
    await app.close();
    process.env = env;
  });

  const login = (forwarded: string, bearer?: string) => {
    const req = request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .set("X-Forwarded-For", forwarded);
    return bearer ? req.set("Authorization", `Bearer ${bearer}`) : req;
  };
  const token = (sub: string, secret: string, expiresIn = "15m") =>
    jwt.sign({ sub }, { secret, expiresIn });

  it("un visiteur bloqué ne bloque pas les autres", async () => {
    await login("203.0.113.1").expect(201);
    await login("203.0.113.1").expect(201);
    await login("203.0.113.1").expect(429);
    await login("203.0.113.2").expect(201);
  });

  it("ignore les adresses ajoutées par le client devant celle du proxy", async () => {
    await login("198.51.100.1, 203.0.113.1").expect(201);
    await login("198.51.100.2, 203.0.113.1").expect(201);
    await login("198.51.100.3, 203.0.113.1").expect(429);
  });

  it("un compte existant ne donne pas d'essais de connexion en plus", async () => {
    await login("203.0.113.1", token("a", "acces")).expect(201);
    await login("203.0.113.1", token("b", "acces")).expect(201);
    await login("203.0.113.1", token("c", "acces")).expect(429);
  });

  it("sépare les sessions relayées par le serveur web", async () => {
    const profiles = (value: string) =>
      request(app.getHttpServer())
        .get("/api/v1/profiles")
        .set("Authorization", `Bearer ${value}`);
    const refresh = (value: string) =>
      request(app.getHttpServer())
        .post("/api/v1/auth/refresh")
        .send({ refresh_token: value });
    await profiles(token("a", "acces")).expect(200);
    await profiles(token("a", "acces", "-1m")).expect(200);
    await profiles(token("a", "acces")).expect(429);
    await profiles(token("b", "acces")).expect(200);
    await refresh(token("a", "refresh")).expect(201);
    await refresh(token("a", "refresh")).expect(201);
    await refresh(token("a", "refresh")).expect(429);
    await refresh(token("b", "refresh")).expect(201);
  });

  it("compte les jetons falsifiés par adresse", () => {
    const req = (secret: string) => ({
      path: "/api/v1/profiles",
      ip: "203.0.113.9",
      headers: { authorization: `Bearer ${token("a", secret)}` },
    });
    expect(throttleTracker(req("faux"))).toBe("ip:203.0.113.9");
    expect(throttleTracker(req("acces"))).toBe("user:a");
  });

  it("regroupe une adresse IPv6 par préfixe /64", () => {
    expect(clientAddress("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2::/64");
    expect(clientAddress("2001:db8:1:2:bbbb::9")).toBe("2001:db8:1:2::/64");
    expect(clientAddress("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(clientAddress("::ffff:203.0.113.1")).toBe("203.0.113.1");
  });
});
