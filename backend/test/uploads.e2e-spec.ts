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
});
