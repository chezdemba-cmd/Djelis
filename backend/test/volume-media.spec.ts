import { createHash, randomBytes, randomUUID } from "crypto";
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { JwtService } from "@nestjs/jwt";
import { PrismaService } from "../src/prisma.service";
import { JwtStrategy } from "../src/auth/jwt.strategy";
import request = require("supertest");

describe("Volume média", () => {
  const root = mkdtempSync(join(tmpdir(), "djelis-"));
  const sha = (s: string) => createHash("sha256").update(s).digest("hex");
  const cover = sha("picture") + ".png";
  const mp4 = sha("video") + ".mp4";
  const ref =
    "https://example.invalid/storage/v1/object/public/media/movie.mp4";
  const picture = "https://example.invalid/cover.png";
  const content = {
    id: randomUUID(),
    type: "AUDIO",
    isPremium: true,
    thumbnailUrl: picture,
    trailerCfId: ref,
    episodes: [{ id: randomUUID(), cfStreamId: ref }],
  };
  const env = process.env;
  let app: INestApplication;
  let auth: string;
  let server: any;
  let sanitize: any;
  const token = () => request(server).post("/api/v1/stream/token");
  const api = "/api/v1/media/";

  beforeAll(async () => {
    const secret = randomBytes(32).toString("hex");
    process.env = {
      ...env,
      DJELIS_MEDIA_ROOT: root,
      JWT_SECRET: secret,
      PUBLIC_API_URL: "https://example.invalid",
      LAUNCH_MODE: "true",
    };
    writeFileSync(join(root, cover), "picture");
    writeFileSync(join(root, mp4), "video");
    writeFileSync(
      join(root, "index.json"),
      JSON.stringify({ [sha(ref)]: mp4, [sha(picture)]: cover })
    );
    const { MediaController } = await import("../src/catalog/media.controller");
    const { StreamController } = await import(
      "../src/catalog/stream.controller"
    );
    sanitize = (await import("../src/catalog/media-sanitizer")).stripMediaRefs;
    const user = {
      id: randomUUID(),
      isActive: true,
      subscriptions: [],
      rentals: [],
    };
    const db = {
      user: { findUnique: async () => user },
      content: { findFirst: async () => content },
      episode: { findFirst: async () => null },
      rightsTerritory: { count: async () => 0 },
      profile: { findFirst: async () => ({ id: randomUUID() }) },
      watchHistory: {
        findMany: async () => [{ content, episode: content.episodes[0] }],
      },
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [MediaController, StreamController],
      providers: [JwtStrategy, { provide: PrismaService, useValue: db }],
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api/v1");
    await app.init();
    server = app.getHttpServer();
    auth = "Bearer " + new JwtService({ secret }).sign({ sub: user.id });
  });

  afterAll(async () => {
    process.env = env;
    await app?.close();
    for (const name of [cover, mp4, "index.json"]) unlinkSync(join(root, name));
    rmdirSync(root);
  });

  it("publie seulement les pochettes et masque les références privées", async () => {
    const safe = sanitize(content);
    expect(safe.thumbnailUrl).toBe(
      "https://example.invalid" + api + "covers/" + cover
    );
    expect(safe.requiresPlaybackToken).toBe(true);
    expect(safe.episodes[0].requiresPlaybackToken).toBe(true);
    expect(JSON.stringify(safe)).not.toContain(ref);
    const history = await request(server)
      .get("/api/v1/stream/history?profile_id=p")
      .set("Authorization", auth)
      .expect(200);
    expect(history.text).not.toContain(ref);
    expect(history.body[0].episode.requiresPlaybackToken).toBe(true);
    await request(server)
      .get(api + "covers/" + cover)
      .expect(200)
      .expect("Content-Type", /png/);
    await request(server)
      .get(api + "covers/" + mp4)
      .expect(404);
    await request(server)
      .get(api + "covers/index.json")
      .expect(404);
    await request(server)
      .get(api + "play/" + mp4)
      .expect(403);
  });

  it("refuse les requêtes anonymes, les épisodes étrangers et les accès sans droits", async () => {
    const body = { content_id: content.id };
    await token().send(body).expect(401);
    await token().set("Authorization", auth).send({}).expect(400);
    await token()
      .set("Authorization", auth)
      .send({ ...body, episode_id: randomUUID() })
      .expect(404);
    process.env.LAUNCH_MODE = "false";
    try {
      await token().set("Authorization", auth).send(body).expect(403);
    } finally {
      process.env.LAUNCH_MODE = "true";
    }
  });

  it("autorise la lecture audio connectée en lancement et refuse les liens modifiés ou expirés", async () => {
    const result = await token()
      .set("Authorization", auth)
      .send({ content_id: content.id })
      .expect(200);
    const url = new URL(result.body.signed_url);
    const path = url.pathname + url.search;
    expect(url.pathname).toBe(api + "play/" + mp4);
    await request(server)
      .get(path)
      .set("Range", "bytes=0-1")
      .expect(206)
      .expect("Content-Range", "bytes 0-1/5")
      .expect("Cache-Control", /no-store/);
    await request(server)
      .get(path.replace(/signature=.*/, "signature=" + "0".repeat(64)))
      .expect(403);
    const now = jest.spyOn(Date, "now").mockReturnValue(Date.now() + 3700000);
    try {
      await request(server).get(path).expect(403);
    } finally {
      now.mockRestore();
    }
  });
});
