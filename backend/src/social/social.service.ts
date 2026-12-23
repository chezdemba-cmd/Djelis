import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from "@nestjs/common";
import { Prisma, SocialNetwork } from "@prisma/client";
import { PrismaService } from "../prisma.service";
import { isKidsFriendly, visibleNow } from "../catalog/public";
import {
  BufferChannel,
  BufferClient,
  BufferPost,
  BufferRefusal,
  BufferUncertain,
} from "./buffer.client";

const MINUTE = 60_000;
/** Laisse le temps de corriger une fiche avant son annonce. */
const DELAY_MS = 5 * MINUTE;
/** Un titre plus ancien n'est plus une nouveauté. */
const FRESH_MS = 48 * 60 * MINUTE;
const RETRY_AFTER_MS = 10 * MINUTE;
const MAX_ATTEMPTS = 3;
const CHANNELS_TTL_MS = 60 * MINUTE;
const NETWORKS: SocialNetwork[] = ["FACEBOOK", "TIKTOK"];

type Announced = Prisma.ContentGetPayload<{
  include: { creator: true; socialPosts: true };
}>;

/**
 * Annonce chaque nouveau titre une seule fois sur Facebook et TikTok, y compris
 * quand sa diffusion commence à une date choisie. Sans `BUFFER_API_KEY`, ce
 * service ne fait rien.
 */
@Injectable()
export class SocialService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(SocialService.name);
  private timer?: NodeJS.Timeout;
  private running = false;
  private channels: BufferChannel[] = [];
  private channelsAt = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly buffer: BufferClient
  ) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV !== "production" || !this.buffer.isConfigured())
      return;
    this.timer = setInterval(() => void this.tick(), MINUTE);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.announce();
    } catch (error) {
      this.logger.error(`Annonces interrompues : ${error.message}`);
    } finally {
      this.running = false;
    }
  }

  async announce(now = Date.now()) {
    const ready = new Date(now - DELAY_MS);
    const retry = {
      status: "RETRY",
      attempts: { lt: MAX_ATTEMPTS },
      updatedAt: { lte: new Date(now - RETRY_AFTER_MS) },
    } satisfies Prisma.SocialPostWhereInput;
    const contents = await this.prisma.content.findMany({
      where: {
        ...visibleNow(),
        // Seuls les titres DjeliSon ont une page publique à partager.
        type: "AUDIO",
        publishedAt: { gte: new Date(now - FRESH_MS), lte: ready },
        createdAt: { lte: ready },
        OR: [
          ...NETWORKS.map((network) => ({
            socialPosts: { none: { network } },
          })),
          { socialPosts: { some: retry } },
        ],
      },
      include: { creator: true, socialPosts: true },
      orderBy: { publishedAt: "asc" },
      take: 20,
    });

    for (const content of contents) {
      if (!isKidsFriendly(content.ageRating)) continue;
      for (const network of NETWORKS) {
        const channel = await this.channelFor(network, now);
        if (!channel) continue;
        const id = await this.claim(content, network, retry);
        if (id) await this.send(id, content, network, channel);
      }
    }
  }

  private async channelFor(network: SocialNetwork, now: number) {
    if (now - this.channelsAt > CHANNELS_TTL_MS) {
      this.channels = await this.buffer.channels();
      this.channelsAt = now;
    }
    return this.channels.find(({ service, type }) =>
      network === "FACEBOOK"
        ? service === "facebook" && type === "page"
        : service === "tiktok"
    );
  }

  /** Réserve l'envoi en base : deux instances ne publient jamais deux fois. */
  private async claim(
    content: Announced,
    network: SocialNetwork,
    retry: Prisma.SocialPostWhereInput
  ): Promise<string | null> {
    const known = content.socialPosts.find((post) => post.network === network);
    if (known) {
      const { count } = await this.prisma.socialPost.updateMany({
        where: { ...retry, id: known.id },
        data: { status: "PENDING", attempts: { increment: 1 } },
      });
      return count === 1 ? known.id : null;
    }
    try {
      const { id } = await this.prisma.socialPost.create({
        data: { contentId: content.id, network },
        select: { id: true },
      });
      return id;
    } catch (error) {
      if (error.code === "P2002") return null;
      throw error;
    }
  }

  private async send(
    id: string,
    content: Announced,
    network: SocialNetwork,
    channel: BufferChannel
  ) {
    try {
      const post =
        network === "FACEBOOK"
          ? facebookPost(content)
          : await this.tiktokPost(content, channel);
      const externalId = await this.buffer.publish(channel.id, post);
      await this.prisma.socialPost.update({
        where: { id },
        data: { status: "SENT", externalId, error: null },
      });
      this.logger.log(`${network} : titre ${content.id} annoncé.`);
    } catch (error) {
      // Résultat inconnu ou refus : ne pas réessayer. Sinon, rien n'est parti.
      const final =
        error instanceof BufferUncertain || error instanceof BufferRefusal;
      await this.prisma.socialPost.update({
        where: { id },
        data: {
          status: final ? "FAILED" : "RETRY",
          error: String(error.message).slice(0, 300),
        },
      });
      this.channelsAt = 0;
      this.logger.error(
        `${network} : échec pour ${content.id} (${error.message}).`
      );
    }
  }

  private async tiktokPost(
    content: Announced,
    channel: BufferChannel
  ): Promise<BufferPost> {
    // Affiche verticale créée par le site, convertie en WebP pour TikTok.
    const poster = `${path(content)}/affiche`;
    const res = await fetch(
      `${site()}/_next/image?url=${encodeURIComponent(poster)}&w=1080&q=75`,
      { headers: { Accept: "image/webp" }, signal: AbortSignal.timeout(20_000) }
    );
    if (!res.ok || res.headers.get("content-type") !== "image/webp") {
      throw new Error(`Affiche indisponible (HTTP ${res.status})`);
    }
    const image = await this.buffer.uploadImage(
      channel.organizationId,
      "affiche.webp",
      Buffer.from(await res.arrayBuffer())
    );
    return tiktokPost(content, image);
  }
}

const site = () =>
  (process.env.APP_URL || "https://djelis.com").replace(/\/+$/, "");
const path = ({ slug }: Announced) => `/djelison/${encodeURIComponent(slug)}`;
const name = ({ title, creator }: Announced) =>
  `« ${title} »${creator?.displayName ? ` de ${creator.displayName}` : ""}`;

export function facebookPost(content: Announced): BufferPost {
  const url = site() + path(content);
  const action = content.youtubeId ? "Regardez" : "Écoutez";
  return {
    text: [
      `Nouveau sur Djeli’S : ${name(content)}`,
      content.synopsis?.trim().slice(0, 600),
      `${action} ce titre : ${url}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
    metadata: { facebook: { type: "post", linkAttachment: { url } } },
  };
}

export function tiktokPost(content: Announced, image: string): BufferPost {
  const title = [content.title, content.creator?.displayName]
    .filter(Boolean)
    .join(" – ");
  return {
    text: `Nouveau sur Djeli’S : ${name(
      content
    )}\nÀ découvrir sur djelis.com\n\n#DjeliS #DjeliSon #MusiqueAfricaine`,
    // TikTok demande de signaler la promotion de sa propre activité.
    metadata: { tiktok: { title: title.slice(0, 90), isBrandOrganic: true } },
    assets: [{ image: { id: image } }],
  };
}
