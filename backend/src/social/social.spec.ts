import { BufferClient } from "./buffer.client";
import { SocialService } from "./social.service";

const page = {
  id: "fb",
  organizationId: "org",
  service: "facebook",
  type: "page",
  isDisconnected: false,
  isLocked: false,
};
const tiktok = { ...page, id: "tt", service: "tiktok", type: "business" };
const track = {
  id: "c1",
  slug: "nga-rapou-1",
  title: "Nga rapou",
  synopsis: "Rap malien",
  ageRating: "G",
  youtubeId: "0cUZIK-r8_c",
  creator: { displayName: "Kisto Dem" },
  socialPosts: [],
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

describe("Annonces sur les réseaux sociaux", () => {
  const previous = process.env;
  const fetchMock = jest.fn();
  let prisma: any;
  let channels: any[];
  let publish: () => Response | Promise<Response>;
  let posted: any[];
  let service: SocialService;

  beforeEach(() => {
    process.env = {
      ...previous,
      BUFFER_API_KEY: "cle-secrete",
      APP_URL: "https://djelis.com/",
    };
    channels = [page, tiktok];
    posted = [];
    publish = () => json({ data: { createPost: { post: { id: "p1" } } } });
    global.fetch = fetchMock.mockReset().mockImplementation((url, init) => {
      if (url.includes("/_next/image")) {
        return Promise.resolve(
          new Response("webp", { headers: { "content-type": "image/webp" } })
        );
      }
      if (url.startsWith("https://uploads.buffer.com")) {
        return Promise.resolve(json({ id: "img", status: "ready" }, 201));
      }
      const { query, variables } = JSON.parse(init.body);
      if (query.includes("createPost")) {
        posted.push(variables.input);
        return Promise.resolve().then(publish);
      }
      return Promise.resolve(
        json({
          data: query.includes("account")
            ? { account: { organizations: [{ id: "org" }] } }
            : { channels },
        })
      );
    }) as any;
    prisma = {
      content: { findMany: jest.fn().mockResolvedValue([track]) },
      socialPost: {
        create: jest.fn(({ data }) => Promise.resolve({ id: data.network })),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    service = new SocialService(prisma, new BufferClient());
    (service as any).logger = { log: jest.fn(), error: jest.fn() };
  });
  afterAll(() => {
    process.env = previous;
  });

  const status = (id: string) =>
    prisma.socialPost.update.mock.calls.find(([a]) => a.where.id === id)?.[0]
      .data.status;

  it("annonce le titre sur les deux réseaux, avec sa fiche publique", async () => {
    await service.announce();
    expect(posted).toHaveLength(2);
    const [facebook, video] = posted;
    expect(facebook).toMatchObject({
      channelId: "fb",
      mode: "shareNow",
      schedulingType: "automatic",
      metadata: {
        facebook: {
          type: "post",
          linkAttachment: { url: "https://djelis.com/djelison/nga-rapou-1" },
        },
      },
    });
    expect(facebook.text).toContain("« Nga rapou » de Kisto Dem");
    expect(facebook.assets).toBeUndefined();
    expect(video).toMatchObject({
      channelId: "tt",
      assets: [{ image: { id: "img" } }],
      metadata: { tiktok: { title: "Nga rapou – Kisto Dem" } },
    });
    expect(status("FACEBOOK")).toBe("SENT");
    expect(status("TIKTOK")).toBe("SENT");
  });

  it("ne cherche que les nouveautés visibles et laisse un délai de correction", async () => {
    const now = Date.parse("2026-12-24T12:00:00Z");
    await service.announce(now);
    const { where } = prisma.content.findMany.mock.calls[0][0];
    expect(where).toMatchObject({ isActive: true, type: "AUDIO" });
    expect(where.publishedAt).toEqual({
      gte: new Date("2026-12-22T12:00:00Z"),
      lte: new Date("2026-12-24T11:55:00Z"),
    });
  });

  it("ignore les titres pour adultes, sans appeler Buffer", async () => {
    prisma.content.findMany.mockResolvedValue([{ ...track, ageRating: "18+" }]);
    await service.announce();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("ne publie pas quand une autre instance a réservé l'envoi", async () => {
    prisma.socialPost.create.mockRejectedValue({ code: "P2002" });
    await service.announce();
    expect(posted).toHaveLength(0);
  });

  it("ne reprend ni une réponse perdue ni un refus", async () => {
    channels = [page];
    publish = () => Promise.reject(new Error("délai dépassé"));
    await service.announce();
    expect(status("FACEBOOK")).toBe("FAILED");

    prisma.socialPost.update.mockClear();
    publish = () => json({ data: { createPost: { message: "Refusé" } } });
    await service.announce();
    expect(status("FACEBOOK")).toBe("FAILED");
  });

  it("reprend un échec antérieur à la publication", async () => {
    channels = [page];
    publish = () => json({}, 429);
    await service.announce();
    expect(status("FACEBOOK")).toBe("RETRY");

    prisma.content.findMany.mockResolvedValue([
      {
        ...track,
        socialPosts: [{ id: "ligne", network: "FACEBOOK", status: "RETRY" }],
      },
    ]);
    publish = () => json({ data: { createPost: { post: { id: "p2" } } } });
    await service.announce(Date.now() + 1);
    expect(prisma.socialPost.updateMany.mock.calls[0][0].where).toMatchObject({
      id: "ligne",
      status: "RETRY",
      attempts: { lt: 3 },
    });
    expect(status("ligne")).toBe("SENT");
  });

  it("laisse de côté un compte déconnecté et ne divulgue pas la clé", async () => {
    channels = [{ ...page, isDisconnected: true }, tiktok];
    publish = () => json({}, 401);
    await service.announce();
    expect(posted.map((p) => p.channelId)).toEqual(["tt"]);
    const logs = JSON.stringify([
      (service as any).logger.error.mock.calls,
      prisma.socialPost.update.mock.calls,
    ]);
    expect(logs).not.toContain("cle-secrete");
  });

  it("reste inactif sans clé", () => {
    delete process.env.BUFFER_API_KEY;
    process.env.NODE_ENV = "production";
    service.onApplicationBootstrap();
    expect((service as any).timer).toBeUndefined();
  });
});
