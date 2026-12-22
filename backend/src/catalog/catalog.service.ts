import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma.service";
import { ContentType } from "@prisma/client";
import { stripMediaRefs } from "./media-sanitizer";
import { coverUrl } from "./volume-media";
import { classifyAudio, djelisonSections } from "./djelison";

@Injectable()
export class CatalogService {
  constructor(private prisma: PrismaService) {}

  /** Mode lancement : DjaaSoo (vidéo) fermé — on ne sert que l'audio partout. */
  private get launchMode(): boolean {
    return process.env.LAUNCH_MODE === "true";
  }

  /** Fragment `where` Prisma qui exclut la vidéo en mode lancement. */
  private get launchTypeFilter(): { type?: ContentType } {
    return this.launchMode ? { type: ContentType.AUDIO } : {};
  }

  mapContentToMobile(content: any) {
    if (!content) return null;
    return {
      id: content.id,
      slug: content.slug,
      title: content.title,
      artist: content.creator?.displayName || "",
      published_at: content.publishedAt || null,
      synopsis: content.synopsis || "",
      poster_url: coverUrl(content.thumbnailUrl) || "",
      // La lecture passe par POST /stream/token (contrôle des droits + URL signée).
      trailer_url: null,
      // Source YouTube (contenu gratuit/promo) : lecture directe via l'embed,
      // sans /stream/token.
      youtube_id: content.youtubeId || null,
      source: content.youtubeId ? "youtube" : "storage",
      has_media: Boolean(content.trailerCfId || content.youtubeId),
      type: content.type.toLowerCase(),
      ...(content.type === "AUDIO" && classifyAudio(content)),
      category_id: content.categoryId?.toString(),
      category: content.category ? { name: content.category.name } : null,
      release_year: content.publishedAt
        ? new Date(content.publishedAt).getFullYear()
        : 2026,
      age_rating: content.ageRating || "G",
      is_featured: content.isPremium || false,
      is_original: true,
      episodes: content.episodes
        ? content.episodes.map((e) => ({
            id: e.id,
            season: e.seasonNumber,
            episode_number: e.episodeNumber,
            title: e.title,
            synopsis: e.synopsis || "",
            duration_min: Math.ceil(e.duration / 60),
            thumbnail_url: coverUrl(content.thumbnailUrl) || "",
          }))
        : [],
    };
  }

  // Separates landing page components into DjaaSoo (Video) and DjeliSon (Audio)
  async getHomeFeed(country?: string) {
    // Mode lancement : DjaaSoo n'est pas encore ouvert au public. On ne renvoie
    // aucun contenu vidéo (le catalogue reste privé le temps de le constituer).
    const launchMode = this.launchMode;

    const djaasooVideos = launchMode
      ? []
      : await this.prisma.content.findMany({
          where: {
            type: ContentType.VIDEO,
            isActive: true,
            rightsTerritories: country
              ? {
                  some: {
                    countryCode: country,
                    isAllowed: true,
                  },
                }
              : undefined,
          },
          take: 50,
          orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
          include: { creator: true, category: true, genre: true },
        });

    const djelisonAudios = await this.prisma.content.findMany({
      where: {
        type: ContentType.AUDIO,
        isActive: true,
        rightsTerritories: country
          ? {
              some: {
                countryCode: country,
                isAllowed: true,
              },
            }
          : undefined,
      },
      take: 50,
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      include: { creator: true, category: true, genre: true },
    });

    return {
      launchMode,
      djaasoo: {
        title: "DjaaSoo - Vidéos & Cinéma",
        locked: launchMode,
        contents: djaasooVideos.map(stripMediaRefs),
      },
      djelison: {
        title: "DjeliSon",
        sections: djelisonSections,
        contents: djelisonAudios.map((item) => ({
          ...stripMediaRefs(item),
          ...classifyAudio(item),
        })),
      },
    };
  }

  async getFeatured(country?: string) {
    const territoryFilter = country
      ? {
          some: {
            countryCode: country.toUpperCase(),
            isAllowed: true,
          },
        }
      : undefined;

    // Mode lancement : pas de héros ni de rangée vidéo.
    const heroVideo = this.launchMode
      ? null
      : await this.prisma.content.findFirst({
          where: {
            type: ContentType.VIDEO,
            isActive: true,
            rightsTerritories: territoryFilter,
          },
          include: {
            creator: true,
            category: true,
            genre: true,
            episodes: true,
          },
        });

    const djaasooVideos = this.launchMode
      ? []
      : await this.prisma.content.findMany({
          where: {
            type: ContentType.VIDEO,
            isActive: true,
            rightsTerritories: territoryFilter,
          },
          take: 10,
          orderBy: { createdAt: "desc" },
          include: {
            creator: true,
            category: true,
            genre: true,
            episodes: true,
          },
        });

    const djelisonAudios = await this.prisma.content.findMany({
      where: {
        type: ContentType.AUDIO,
        isActive: true,
        rightsTerritories: territoryFilter,
      },
      take: 10,
      orderBy: { createdAt: "desc" },
      include: { creator: true, category: true, genre: true, episodes: true },
    });

    return {
      hero: heroVideo ? this.mapContentToMobile(heroVideo) : null,
      rows: [
        {
          title: "Cinéma & Long-métrages",
          contents: djaasooVideos.map((v) => this.mapContentToMobile(v)),
        },
        {
          title: "DjeliSon",
          contents: djelisonAudios.map((a) => this.mapContentToMobile(a)),
        },
      ],
    };
  }

  async getContents(
    type?: string,
    categoryId?: string,
    countryCode?: string,
    page = 1,
    limit = 20
  ) {
    const skip = (page - 1) * limit;

    let contentTypes: ContentType[] = [];
    if (type) {
      if (
        type.toLowerCase() === "video" ||
        type.toLowerCase() === "film" ||
        type.toLowerCase() === "series"
      ) {
        contentTypes = [ContentType.VIDEO];
      } else if (
        type.toLowerCase() === "audio" ||
        type.toLowerCase() === "podcast" ||
        type.toLowerCase() === "music"
      ) {
        contentTypes = [ContentType.AUDIO];
      }
    }

    const whereClause: any = {
      isActive: true,
      ...(contentTypes.length > 0 ? { type: { in: contentTypes } } : {}),
      ...this.launchTypeFilter, // mode lancement : force l'audio uniquement
      ...(categoryId ? { categoryId: parseInt(categoryId, 10) } : {}),
      ...(countryCode
        ? {
            rightsTerritories: {
              some: { countryCode: countryCode.toUpperCase(), isAllowed: true },
            },
          }
        : {}),
    };

    const [contents, total] = await Promise.all([
      this.prisma.content.findMany({
        where: whereClause,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: { creator: true, category: true, genre: true, episodes: true },
      }),
      this.prisma.content.count({ where: whereClause }),
    ]);

    return {
      data: contents.map((c) => this.mapContentToMobile(c)),
      ...(type?.toLowerCase() === "audio" && { sections: djelisonSections }),
      meta: {
        total,
        page,
        lastPage: Math.ceil(total / limit),
      },
    };
  }

  async getContentById(id: string) {
    const content = await this.prisma.content.findUnique({
      where: { id },
      include: {
        creator: true,
        category: true,
        genre: true,
        episodes: {
          orderBy: { episodeNumber: "asc" },
        },
      },
    });

    if (
      !content ||
      !content.isActive ||
      (this.launchMode && content.type === ContentType.VIDEO)
    ) {
      throw new NotFoundException("Contenu introuvable ou indisponible.");
    }

    return stripMediaRefs(content);
  }

  async getContentDetail(id: string) {
    let content;
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        id
      );

    if (isUuid) {
      content = await this.prisma.content.findUnique({
        where: { id },
        include: { creator: true, category: true, genre: true, episodes: true },
      });
    } else {
      content = await this.prisma.content.findFirst({
        where: { slug: id },
        include: { creator: true, category: true, genre: true, episodes: true },
      });
    }

    if (
      !content ||
      !content.isActive ||
      (this.launchMode && content.type === ContentType.VIDEO)
    ) {
      throw new NotFoundException("Contenu introuvable ou indisponible.");
    }

    return this.mapContentToMobile(content);
  }

  async getPopular(country?: string) {
    const contents = await this.prisma.content.findMany({
      where: {
        isActive: true,
        ...this.launchTypeFilter,
        rightsTerritories: country
          ? {
              some: {
                countryCode: country.toUpperCase(),
                isAllowed: true,
              },
            }
          : undefined,
      },
      take: 10,
      orderBy: { createdAt: "desc" },
      include: { creator: true, category: true, genre: true, episodes: true },
    });

    return contents.map((c) => this.mapContentToMobile(c));
  }

  async search(query: string, page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    const [results, total] = await Promise.all([
      this.prisma.content.findMany({
        where: {
          isActive: true,
          ...this.launchTypeFilter,
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { synopsis: { contains: query, mode: "insensitive" } },
            {
              creator: {
                displayName: { contains: query, mode: "insensitive" },
              },
            },
          ],
        },
        skip,
        take: limit,
        include: { creator: true, category: true, genre: true, episodes: true },
      }),
      this.prisma.content.count({
        where: {
          isActive: true,
          ...this.launchTypeFilter,
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { synopsis: { contains: query, mode: "insensitive" } },
            {
              creator: {
                displayName: { contains: query, mode: "insensitive" },
              },
            },
          ],
        },
      }),
    ]);

    return {
      data: results.map((c) => this.mapContentToMobile(c)),
      meta: {
        total,
        page,
        lastPage: Math.ceil(total / limit),
      },
    };
  }
}
