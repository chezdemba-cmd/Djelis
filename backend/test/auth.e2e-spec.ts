import "dotenv/config";
import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import * as request from "supertest";
import { AppModule } from "../src/app.module";
import { configure } from "../src/bootstrap";
import { EmailService } from "../src/notifications/public";
import { PrismaService } from "../src/prisma.service";

jest.setTimeout(30000);

describe("AuthController (e2e)", () => {
  let app: INestApplication;
  const testUser = {
    email: `test-${Date.now()}@example.com`,
    password: "password123",
  };
  let accessToken: string;
  let refreshToken: string;
  const mail = {
    isConfigured: () => true,
    sendEmailVerification: jest.fn().mockResolvedValue({ delivered: true }),
    sendPasswordReset: jest.fn().mockResolvedValue({ delivered: true }),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(EmailService)
      .useValue(mail)
      .compile();

    app = moduleFixture.createNestApplication();
    configure(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it("/api/v1/auth/register (POST) - Success", () => {
    return request(app.getHttpServer())
      .post("/api/v1/auth/register")
      .send(testUser)
      .expect(201)
      .expect((res) => {
        expect(res.body.access_token).toBeDefined();
        expect(res.body.user.email).toEqual(testUser.email);
        accessToken = res.body.access_token;
        refreshToken = res.body.refresh_token;
      });
  });

  it("/api/v1/auth/register (POST) - Duplicate Email", () => {
    return request(app.getHttpServer())
      .post("/api/v1/auth/register")
      .send(testUser)
      .expect(409); // Conflict
  });

  it("/api/v1/auth/login (POST) - Success", () => {
    return request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .send({
        email: testUser.email,
        password: testUser.password,
      })
      .expect(200)
      .expect((res) => {
        expect(res.body.access_token).toBeDefined();
      });
  });

  it("/api/v1/auth/login (POST) - Bad Password", () => {
    return request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .send({
        email: testUser.email,
        password: "wrongpassword",
      })
      .expect(401);
  });

  it("/api/v1/profiles (GET) - Unauthorized without token", () => {
    return request(app.getHttpServer()).get("/api/v1/profiles").expect(401);
  });

  it("/api/v1/profiles (GET) - Success with token", () => {
    return request(app.getHttpServer())
      .get("/api/v1/profiles")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);
  });

  it("checks admin permissions against the database on every request", async () => {
    const prisma = app.get(PrismaService);
    const dashboard = () =>
      request(app.getHttpServer()).get("/api/v1/admin/dashboard");
    const signed = () =>
      dashboard().set("Authorization", `Bearer ${accessToken}`);
    await dashboard().expect(401);
    await signed().expect(403);
    const where = { email: testUser.email };
    try {
      await prisma.user.update({ where, data: { role: "ADMIN" } });
      await signed().expect(200);
      await prisma.user.update({ where, data: { isActive: false } });
      await signed().expect(401);
    } finally {
      await prisma.user.update({
        where,
        data: { isActive: true, role: "USER" },
      });
    }
    await signed().expect(403);
  });

  it("publie et reclasse un direct DjeliSon uniquement avec le rôle administrateur", async () => {
    const prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const path = "/api/v1/admin/contents";
    const auth = `Bearer ${accessToken}`;
    const where = { email: testUser.email };
    const category = await prisma.category.upsert({
      where: { slug: "djelison" },
      create: { name: "DjeliSon (Audio)", slug: "djelison" },
      update: {},
    });
    const title = "Live de test " + Date.now();
    const patch = (id: string) =>
      request(server).patch(`${path}/${id}/classification`);
    const isLive = { section: "live", category: "Concerts" };
    const item = {
      title,
      type: "Audio / Podcast",
      youtubeUrl: "https://youtube.com/live/testVideo01",
      ...isLive,
    };
    await patch("absent").send(isLive).expect(401);
    await patch("absent").set("Authorization", auth).send(isLive).expect(403);
    await request(server)
      .post(path)
      .set("Authorization", auth)
      .send(item)
      .expect(403);
    try {
      await prisma.user.update({ where, data: { role: "ADMIN" } });
      const { body: created } = await request(server)
        .post(path)
        .set("Authorization", auth)
        .send(item)
        .expect(201);
      expect(created.categoryId).toBe(category.id);
      const home = async () => {
        const { body } = await request(server)
          .get("/api/v1/catalog/home")
          .expect(200);
        return body.djelison.contents.find((c) => c.id === created.id);
      };
      expect(await home()).toMatchObject({
        section: "live",
        subcategory: "Concerts",
        youtubeId: "testVideo01",
      });
      await patch(created.id)
        .set("Authorization", auth)
        .send({ ...isLive, category: "Rap" })
        .expect(400);
      await patch(created.id)
        .set("Authorization", auth)
        .send({ ...isLive, category: "Émissions" })
        .expect(200);
      expect(await home()).toMatchObject({
        section: "live",
        subcategory: "Émissions",
      });
      const { body } = await request(server)
        .get("/api/v1/catalogue/contents?type=audio")
        .expect(200);
      expect(body.data.find((c) => c.id === created.id)).toMatchObject({
        section: "live",
        subcategory: "Émissions",
      });
      expect(body.sections.map((s) => s.id)).toEqual([
        "sons",
        "clips",
        "recits",
        "podcasts",
        "live",
      ]);
    } finally {
      await prisma.user.update({ where, data: { role: "USER" } });
      await prisma.content.deleteMany({ where: { title } });
    }
  });

  it("requires both territorial access and a current entitlement outside launch mode", async () => {
    const prisma = app.get(PrismaService);
    const previous = { ...process.env };
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: testUser.email },
    });
    const slug = "test-" + user.id;
    const category = await prisma.category.create({
      data: { name: slug, slug, genres: { create: { name: slug, slug } } },
      include: { genres: true },
    });
    const media = "https://example.org/test.mp4";
    const content = await prisma.content.create({
      data: {
        categoryId: category.id,
        genreId: category.genres[0].id,
        slug,
        title: slug,
        type: "AUDIO",
        format: "SINGLE",
        isPremium: true,
        isActive: true,
        thumbnailUrl: "https://example.org/test.jpg",
        trailerCfId: media,
        rightsTerritories: { create: { countryCode: "SN" } },
      },
    });
    const post = () =>
      request(app.getHttpServer())
        .post("/api/v1/stream/token")
        .set("Authorization", `Bearer ${accessToken}`);
    const play = (country: string) =>
      post().set("cf-ipcountry", country).send({ content_id: content.id });
    try {
      delete process.env.VERCEL;
      process.env.LAUNCH_MODE = "true";
      process.env.GEO_TRUSTED_PROXY_IPS = "";
      await play("SN").expect(403);
      process.env.GEO_TRUSTED_PROXY_IPS = "127.0.0.1,::1";
      await post().send({ content_id: content.id }).expect(403);
      await play("FR").expect(403);
      await play("SN").expect(200).expect({ signed_url: media });
      process.env.LAUNCH_MODE = "false";
      await play("SN").expect(403);
      const rental = await prisma.rental.create({
        data: {
          userId: user.id,
          contentId: content.id,
          expiresAt: new Date(Date.now() + 60000),
        },
      });
      await play("SN").expect(200);
      await play("FR").expect(403);
      await prisma.rental.update({
        where: { id: rental.id },
        data: { expiresAt: new Date(0) },
      });
      await play("SN").expect(403);
    } finally {
      process.env = previous;
      await prisma.content.delete({ where: { id: content.id } });
      await prisma.category.delete({ where: { id: category.id } });
    }
  });

  it("consumes the recovery link once, revokes sessions and permits login with the new password", async () => {
    const post = (route: string) =>
      request(app.getHttpServer()).post(`/api/v1/auth/${route}`);
    await post("forgot-password").send({ email: testUser.email }).expect(200);
    expect(mail.sendPasswordReset).toHaveBeenCalledTimes(1);
    const [email, link] = mail.sendPasswordReset.mock.calls[0];
    expect(email).toEqual(testUser.email);
    const token = new URL(link).searchParams.get("token");
    const password = "replacement-password";
    const reset = () =>
      post("reset-password").send({ token, new_password: password });
    await reset().expect(200);
    await reset().expect(401);
    await post("refresh").send({ refresh_token: refreshToken }).expect(401);
    await post("login").send(testUser).expect(401);
    await post("login").send({ email, password }).expect(200);
  });
});
