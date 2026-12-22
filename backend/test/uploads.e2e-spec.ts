import "dotenv/config";
import { createHash } from "crypto";
import { existsSync, mkdtempSync, readdirSync, rmSync, utimesSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as request from "supertest";
import { PrismaService } from "../src/prisma.service";

jest.setTimeout(30000);

describe("Envoi de fichiers et modification des fiches", () => {
  const MB = 1024 * 1024;
  const env = process.env;
  const root = mkdtempSync(join(tmpdir(), "djelis-"));
  const uploads = join(root, "uploads");
  const stamp = Date.now();
  const email = `upload-${stamp}@example.com`;
  const artist = `Artiste ${stamp}`;
  const mp3 = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(MB + 500, 7)]);
  const png = Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    Buffer.from(String(stamp)),
  ]);
  const admin = "/api/v1/admin";
  let app: INestApplication;
  let prisma: PrismaService;
  let server: any;
  let auth: string;

  const call = (method: "get" | "post" | "patch", path: string) =>
    request(server)[method](path).set("Authorization", auth);
  const start = (kind: string, size: number) =>
    call("post", `${admin}/uploads`).send({ kind, size });
  const send = (id: string, offset: number | string, data: Buffer) =>
    request(server)
      .put(`${admin}/uploads/${id}?offset=${offset}`)
      .set("Authorization", auth)
      .set("Content-Type", "application/octet-stream")
      .send(data);
  const upload = async (kind: string, data: Buffer) => {
    const { body } = await start(kind, data.length).expect(201);
    let result: any;
    for (let at = 0; at < data.length; at += body.chunkSize) {
      result = await send(
        body.id,
        at,
        data.subarray(at, at + body.chunkSize)
      ).expect(200);
    }
    return result.body.path as string;
  };

  beforeAll(async () => {
    // Le dossier des médias est lu au chargement des modules.
    process.env = { ...env, DJELIS_MEDIA_ROOT: root, LAUNCH_MODE: "true" };
    const { AppModule } = await import("../src/app.module");
    const { configure } = await import("../src/bootstrap");
    const { EmailService } = await import("../src/notifications/public");
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EmailService)
      .useValue({ sendEmailVerification: async () => ({ delivered: true }) })
      .compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    configure(app);
    await app.init();
    server = app.getHttpServer();
    prisma = app.get(PrismaService);
    const { body } = await request(server)
      .post("/api/v1/auth/register")
      .send({ email, password: "password123" })
      .expect(201);
    auth = `Bearer ${body.access_token}`;
    await prisma.category.upsert({
      where: { slug: "djelison" },
      create: { name: "DjeliSon (Audio)", slug: "djelison" },
      update: {},
    });
  });

  afterAll(async () => {
    await prisma?.content.deleteMany({
      where: { title: { contains: String(stamp) } },
    });
    await prisma?.creator.deleteMany({ where: { displayName: artist } });
    await prisma?.user.deleteMany({ where: { email } });
    await app?.close();
    process.env = env;
    rmSync(root, { recursive: true, force: true });
  });

  it("réserve l’envoi et la modification aux administrateurs", async () => {
    await request(server).post(`${admin}/uploads`).send({}).expect(401);
    await request(server).put(`${admin}/uploads/x?offset=0`).expect(401);
    await start("media", 10).expect(403);
    await send("x", 0, mp3.subarray(0, 10)).expect(403);
    await call("patch", `${admin}/contents/x`).send({}).expect(403);
    expect(existsSync(uploads)).toBe(false);
    await prisma.user.update({ where: { email }, data: { role: "ADMIN" } });
  });

  it("refuse les fichiers trop lourds, déguisés ou incohérents", async () => {
    await start("autre", 10).expect(400);
    await start("media", 0).expect(400);
    await start("cover", 11 * MB).expect(413);
    await start("media", 501 * MB).expect(413);
    await send("../../index.json", 0, png).expect(404);
    await send("..%2F..%2Findex.json", 0, png).expect(400);

    const { body } = await start("cover", png.length).expect(201);
    await send(body.id, 0, Buffer.from("<html><script>")).expect(415);
    await send(body.id, 0, mp3.subarray(0, 12)).expect(415);
    await send(body.id, "", png).expect(400);
    await send(body.id, -1, png).expect(400);
    await send(body.id, 4, png).expect(400);
    await send(body.id, 4, png.subarray(4)).expect(409);

    const big = await start("media", 3 * MB).expect(201);
    await send(big.body.id, 0, Buffer.alloc(MB + 1, "ID3")).expect(413);
  });

  it("supprime les envois abandonnés depuis plus d’un jour", async () => {
    const { body } = await start("media", 50).expect(201);
    const old = new Date(Date.now() - 25 * 3600 * 1000);
    utimesSync(join(uploads, body.id + ".part"), old, old);
    await start("media", 50).expect(201);
    expect(readdirSync(uploads)).not.toContain(body.id + ".part");
  });

  it("publie un son envoyé par morceaux puis modifie sa fiche", async () => {
    // Le même morceau reçu deux fois ne change pas le fichier.
    const { body: started } = await start("media", mp3.length).expect(201);
    const first = mp3.subarray(0, started.chunkSize);
    await send(started.id, 0, first).expect(200);
    await send(started.id, 0, first).expect(200, { received: first.length });
    const { body: done } = await send(
      started.id,
      first.length,
      mp3.subarray(first.length)
    ).expect(200);
    const digest = createHash("sha256").update(mp3).digest("hex");
    expect(done.path).toBe(`volume:${digest}.mp3`);
    const coverPath = await upload("cover", png);

    const item = {
      title: `Dépannage ${stamp}`,
      artist,
      synopsis: "Une présentation.",
      type: "Audio / Podcast",
      section: "sons",
      category: "Rap",
      mediaPath: done.path,
      coverPath,
    };
    const create = (changes = {}) =>
      call("post", `${admin}/contents`).send({ ...item, ...changes });
    await create({ mediaPath: "volume:../index.json" }).expect(400);
    await create({ mediaPath: coverPath }).expect(400);
    await create({ mediaPath: `volume:${"0".repeat(64)}.mp3` }).expect(400);
    await create({ type: "Film", section: undefined }).expect(400);
    const { body: created } = await create().expect(201);
    expect(created.slug).toMatch(/^depannage-/);

    const path = `/api/v1/catalog/contents/${created.id}`;
    const sheet = async () => (await request(server).get(path)).body;
    const before = await sheet();
    expect(before).toMatchObject({ artist, has_media: true, section: "sons" });
    expect(JSON.stringify(before)).not.toContain(digest);
    const cover = new URL(before.poster_url).pathname;
    await request(server)
      .get(cover)
      .expect(200)
      .expect("Content-Type", /image\/png/);

    // Le son demande une session, même en connaissant son nom.
    await request(server).get(`/api/v1/media/play/${digest}.mp3`).expect(403);
    await request(server).get(`/api/v1/media/covers/${digest}.mp3`).expect(404);
    await request(server)
      .post("/api/v1/stream/token")
      .send({ content_id: created.id })
      .expect(401);
    const { body: token } = await call("post", "/api/v1/stream/token")
      .send({ content_id: created.id })
      .expect(200);
    const signed = new URL(token.signed_url);
    const { headers } = await request(server)
      .get(signed.pathname + signed.search)
      .set("Range", "bytes=0-2")
      .expect(206);
    expect(headers["content-type"]).toMatch(/audio\/mpeg/);

    const edit = (body: object) =>
      call("patch", `${admin}/contents/${created.id}`).send(body);
    await edit({ title: "" }).expect(400);
    await edit({ isPremium: true }).expect(400);
    await edit({ coverPath: done.path }).expect(400);
    await edit({ synopsis: "Nouveau texte." }).expect(200);
    expect(await sheet()).toMatchObject({
      title: item.title,
      artist,
      synopsis: "Nouveau texte.",
      poster_url: before.poster_url,
    });
    await edit({ artist: ` ${artist.toUpperCase()} ` }).expect(200);
    expect((await sheet()).artist).toBe(artist);
    expect(await prisma.creator.count({ where: { displayName: artist } })).toBe(
      1
    );
    await edit({ artist: "" }).expect(200);
    expect((await sheet()).artist).toBe("");
  });

  it("respecte les dates de diffusion et le profil Jeunesse", async () => {
    const mediaPath = await upload("media", mp3);
    const day = (offset: number) =>
      new Date(Date.now() + offset * 24 * 3600 * 1000)
        .toISOString()
        .slice(0, 10);
    const title = `Diffusion ${stamp}`;
    const item = {
      title,
      type: "Audio / Podcast",
      section: "sons",
      category: "Rap",
      mediaPath,
    };
    const create = (changes: object) =>
      call("post", `${admin}/contents`).send({ ...item, ...changes });
    await create({ publishedAtStart: "2026-02-31" }).expect(400);
    await create({ publishedAtStart: "demain" }).expect(400);
    await create({ ageRating: "libre" }).expect(400);
    await create({
      publishedAtStart: day(2),
      publishedAtEnd: day(1),
    }).expect(400);

    const { body: created } = await create({
      publishedAtStart: day(1),
      publishedAtEnd: day(1),
    }).expect(201);
    const id = created.id;
    const edit = (body: object) =>
      call("patch", `${admin}/contents/${id}`).send(body);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    const profile = (name: string, isChild: boolean) =>
      prisma.profile.create({ data: { userId: user.id, name, isChild } });
    const adult = (await profile("Adulte", false)).id;
    const child = (await profile("Enfant", true)).id;
    const token = (profile_id?: string) =>
      call("post", "/api/v1/stream/token").send({ content_id: id, profile_id });
    const favorite = (profile_id: string) =>
      call("post", `/api/v1/favorites/${id}`).send({ profile_id });
    const favorites = async (profile_id: string) =>
      (await call("get", `/api/v1/favorites?profile_id=${profile_id}`)).body
        .length;
    const history = async (profile_id: string) =>
      (await call("get", `/api/v1/stream/history?profile_id=${profile_id}`))
        .body.length;
    // Fiche, liste, recherche et sélection suivent la même règle.
    const visible = async () => {
      const api = "/api/v1/catalog/";
      const seen = [
        (await request(server).get(`${api}contents/${id}`)).status === 200,
      ];
      for (const path of [
        "contents?type=audio&limit=50",
        `search?q=${encodeURIComponent(title)}`,
      ]) {
        const { text } = await request(server)
          .get(api + path)
          .expect(200);
        seen.push(text.includes(id));
      }
      expect(new Set(seen).size).toBe(1);
      return seen[0];
    };

    // Planifié
    expect(await visible()).toBe(false);
    await token(adult).expect(404);
    expect((await favorite(adult)).body.success).toBe(false);

    // Le dernier jour est inclus, le lendemain est exclu.
    await edit({ publishedAtStart: day(-2), publishedAtEnd: day(0) }).expect(
      200
    );
    expect(await visible()).toBe(true);
    await token().expect(200);
    for (const profileId of [adult, child]) {
      expect((await favorite(profileId)).body.success).toBe(true);
      await prisma.watchHistory.create({
        data: { profileId, contentId: id, progressSeconds: 10 },
      });
      expect(await history(profileId)).toBe(1);
    }
    await edit({ publishedAtEnd: day(-3) }).expect(400);
    await edit({ publishedAtEnd: day(-1) }).expect(200);
    expect(await visible()).toBe(false);
    await token(adult).expect(404);
    expect(await favorites(adult)).toBe(0);
    expect(await history(adult)).toBe(0);
    await edit({ title }).expect(200);
    expect(await visible()).toBe(false);
    await edit({ publishedAtEnd: "" }).expect(200);
    expect(await visible()).toBe(true);

    // Réservé aux profils adultes du compte
    const other = await prisma.user.create({
      data: {
        email: `autre-${stamp}@example.com`,
        passwordHash: "x",
        profiles: { create: { name: "Autre" } },
      },
      include: { profiles: true },
    });
    await edit({ ageRating: "16+" }).expect(200);
    for (const refused of [undefined, "x", child, other.profiles[0].id])
      await token(refused).expect(403);
    await prisma.user.delete({ where: { id: other.id } });
    await token(adult).expect(200);
    expect((await favorite(child)).body.success).toBe(false);
    expect([await favorites(child), await favorites(adult)]).toEqual([0, 1]);
    expect([await history(child), await history(adult)]).toEqual([0, 1]);
  });
});
