import { HttpException } from "@nestjs/common";
import { StreamController } from "./stream.controller";

describe("Streaming territorial access", () => {
  const contentId = "fe3d45a7-c4bf-4c69-bbb1-20174b483928";
  const previous = { ...process.env };
  let prisma: any;
  let controller: StreamController;
  const req = (
    headers: Record<string, unknown> = {},
    peer = "203.0.113.4"
  ) => ({
    user: { id: "user" },
    headers,
    socket: { remoteAddress: peer },
  });
  beforeEach(() => {
    delete process.env.VERCEL;
    delete process.env.GEO_TRUSTED_PROXY_IPS;
    delete process.env.LAUNCH_MODE;
    prisma = {
      user: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ subscriptions: [], rentals: [] }),
      },
      content: {
        findFirst: jest.fn().mockResolvedValue({
          type: "AUDIO",
          isPremium: false,
          episodes: [],
          trailerCfId: "https://cdn.example.com/audio.mp3",
        }),
      },
      rightsTerritory: {
        count: jest.fn().mockResolvedValue(1),
        findFirst: jest
          .fn()
          .mockImplementation(async ({ where }) =>
            where.countryCode === "SN" ? { id: 1 } : null
          ),
      },
    };
    controller = new StreamController(prisma);
  });
  afterAll(() => {
    process.env = previous;
  });

  async function denied(request: ReturnType<typeof req>) {
    try {
      await controller.getStreamToken(request, contentId);
      throw new Error("Unexpected stream access");
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(403);
    }
  }

  it.each([undefined, "", "XX", "T1", "ZZ", "SN,FR", ["SN"]])(
    "denies restricted media with unknown/malformed country %j",
    async (country) => {
      process.env.VERCEL = "1";
      await denied(req({ "x-vercel-ip-country": country }));
      expect(prisma.rightsTerritory.findFirst).not.toHaveBeenCalled();
    }
  );

  it("allows the authorized platform country", async () => {
    process.env.VERCEL = "1";
    await expect(
      controller.getStreamToken(req({ "x-vercel-ip-country": "SN" }), contentId)
    ).resolves.toEqual({ signed_url: "https://cdn.example.com/audio.mp3" });
  });
  it("denies another platform country even with a favorable Cloudflare header", async () => {
    process.env.VERCEL = "1";
    await denied(req({ "x-vercel-ip-country": "FR", "cf-ipcountry": "SN" }));
  });
  it("does not fall back to Cloudflare when Vercel cannot locate the country", async () => {
    process.env.VERCEL = "1";
    await denied(req({ "cf-ipcountry": "SN" }));
  });
  it("ignores country headers from an untrusted direct client", async () => {
    await denied(req({ "x-vercel-ip-country": "SN", "cf-ipcountry": "SN" }));
  });
  it("cannot use a forged forwarded address to impersonate the trusted proxy", async () => {
    process.env.GEO_TRUSTED_PROXY_IPS = "192.0.2.1";
    await denied(req({ "cf-ipcountry": "SN", "x-forwarded-for": "192.0.2.1" }));
  });
  it("accepts Cloudflare country only from the configured immediate peer", async () => {
    process.env.GEO_TRUSTED_PROXY_IPS = "192.0.2.1";
    await expect(
      controller.getStreamToken(
        req({ "cf-ipcountry": "SN" }, "::ffff:192.0.2.1"),
        contentId
      )
    ).resolves.toHaveProperty("signed_url");
  });
  it("preserves worldwide access for unrestricted content", async () => {
    prisma.rightsTerritory.count.mockResolvedValue(0);
    await expect(
      controller.getStreamToken(req(), contentId)
    ).resolves.toHaveProperty("signed_url");
  });
  it("preserves premium access checks after the country is accepted", async () => {
    process.env.VERCEL = "1";
    prisma.content.findFirst.mockResolvedValue({
      type: "VIDEO",
      isPremium: true,
      episodes: [],
    });
    await denied(req({ "x-vercel-ip-country": "SN" }));
  });

  it("allows premium audio during launch only, while retaining country checks", async () => {
    prisma.content.findFirst.mockResolvedValue({
      type: "AUDIO",
      isPremium: true,
      episodes: [],
      trailerCfId: "https://cdn.example.com/clip.mp4",
    });
    process.env.VERCEL = "1";
    const request = req({ "x-vercel-ip-country": "SN" });
    await denied(request);
    process.env.LAUNCH_MODE = "true";
    await denied(req({ "x-vercel-ip-country": "FR" }));
    await expect(
      controller.getStreamToken(request, contentId)
    ).resolves.toEqual({
      signed_url: "https://cdn.example.com/clip.mp4",
    });
  });
});
