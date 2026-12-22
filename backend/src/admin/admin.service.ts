import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { PrismaService } from "../prisma.service";
import { CreateContentDto } from "./dto/create-content.dto";
import { UpdateContentDto } from "./dto/update-content.dto";
import { ClassifyAudioDto } from "./dto/classify-audio.dto";
import { classifyAudio, isStored, selectedGenre } from "../catalog/public";

// Le dernier jour choisi est inclus : la diffusion cesse le lendemain à 0 h UTC.
const firstMoment = (day: string) => new Date(day + "T00:00:00Z");
const afterDay = (day: string) =>
  new Date(firstMoment(day).getTime() + 24 * 3600 * 1000);

function assertPeriod(start: Date | null, end: Date | null) {
  if (start && end && end <= start) {
    throw new BadRequestException(
      "La fin de diffusion doit suivre le début de diffusion."
    );
  }
}

@Injectable()
export class AdminService {
  // Une lecture n'est comptée comme "vue" qu'au-delà de ce seuil de visionnage
  // réel (issu de WatchHistory.progressSeconds), pas au simple clic sur Play.
  private readonly VIEW_THRESHOLD_SECONDS = 30;

  constructor(private readonly prisma: PrismaService) {}

  async getDashboardStats() {
    const usersCount = await this.prisma.user.count();
    const activeSubsCount = await this.prisma.subscription.count({
      where: { status: "ACTIVE" },
    });
    const videosCount = await this.prisma.content.count({
      where: { type: "VIDEO" },
    });
    const audiosCount = await this.prisma.content.count({
      where: { type: "AUDIO" },
    });
    const totalQualifiedViews = await this.prisma.watchHistory.count({
      where: { progressSeconds: { gte: this.VIEW_THRESHOLD_SECONDS } },
    });

    return {
      users: usersCount,
      activeSubs: activeSubsCount,
      videos: videosCount,
      audios: audiosCount,
      totalViews: totalQualifiedViews,
    };
  }

  async getContentStats(contentId: string) {
    const content = await this.prisma.content.findUnique({
      where: { id: contentId },
    });
    if (!content) {
      throw new NotFoundException("Contenu non trouvé");
    }

    const qualifying = await this.prisma.watchHistory.findMany({
      where: {
        contentId,
        progressSeconds: { gte: this.VIEW_THRESHOLD_SECONDS },
      },
      select: { profileId: true, progressSeconds: true },
    });

    const uniqueViewers = new Set(qualifying.map((w) => w.profileId)).size;
    const totalViews = qualifying.length;
    const avgWatchDurationSec =
      totalViews > 0
        ? Math.round(
            qualifying.reduce((sum, w) => sum + w.progressSeconds, 0) /
              totalViews
          )
        : 0;

    return {
      contentId,
      totalViews,
      uniqueViewers,
      avgWatchDurationSec,
    };
  }

  async getAllContents() {
    const contents = await this.prisma.content.findMany({
      orderBy: { createdAt: "desc" },
      include: { category: true, genre: true, creator: true },
    });
    return contents.map((item) =>
      item.type === "AUDIO" ? { ...item, ...classifyAudio(item) } : item
    );
  }

  private async audioGenre(dto: ClassifyAudioDto, youtubeId: string | null) {
    const genre = selectedGenre(dto.section, dto.category, youtubeId);
    const category = await this.prisma.category.findUnique({
      where: { slug: "djelison" },
    });
    if (!category)
      throw new BadRequestException("La catégorie DjeliSon est absente.");
    const categoryId = category.id;
    return this.prisma.genre.upsert({
      where: { categoryId_name: { categoryId, name: genre.name } },
      create: { categoryId, ...genre },
      update: { slug: genre.slug },
    });
  }

  async classify(id: string, dto: ClassifyAudioDto) {
    const item = await this.prisma.content.findUnique({
      where: { id },
      select: { type: true, youtubeId: true },
    });
    if (!item) throw new NotFoundException("Contenu non trouvé");
    if (item.type !== "AUDIO")
      throw new BadRequestException("Contenu hors DjeliSon.");
    const genre = await this.audioGenre(dto, item.youtubeId);
    return this.prisma.content.update({
      where: { id },
      data: { categoryId: genre.categoryId, genreId: genre.id },
      select: { id: true },
    });
  }

  async toggleContentStatus(id: string) {
    const content = await this.prisma.content.findUnique({ where: { id } });
    if (!content) {
      throw new NotFoundException("Contenu non trouvé");
    }
    return this.prisma.content.update({
      where: { id },
      data: { isActive: !content.isActive },
    });
  }

  async deleteContent(id: string) {
    const content = await this.prisma.content.findUnique({ where: { id } });
    if (!content) {
      throw new NotFoundException("Contenu non trouvé");
    }
    return this.prisma.content.delete({
      where: { id },
    });
  }

  // Un même nom retrouve toujours le même artiste, sans tenir compte des majuscules.
  private async creatorFor(artist?: string) {
    const displayName = artist?.trim();
    if (!displayName) return null;
    const existing = await this.prisma.creator.findFirst({
      where: { displayName: { equals: displayName, mode: "insensitive" } },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    return (
      existing ||
      this.prisma.creator.create({
        data: { displayName },
        select: { id: true },
      })
    );
  }

  private assertStored(ref?: string) {
    if (ref && !isStored(ref)) {
      throw new BadRequestException(
        "Fichier introuvable sur le serveur. Recommencez l’envoi."
      );
    }
  }

  async updateContent(id: string, dto: UpdateContentDto) {
    const content = await this.prisma.content.findUnique({
      where: { id },
      select: { publishedAt: true, unpublishedAt: true },
    });
    if (!content) throw new NotFoundException("Contenu non trouvé");
    this.assertStored(dto.coverPath);
    const publishedAt = dto.publishedAtStart
      ? firstMoment(dto.publishedAtStart)
      : content.publishedAt;
    const unpublishedAt =
      dto.publishedAtEnd === undefined
        ? content.unpublishedAt
        : dto.publishedAtEnd
        ? afterDay(dto.publishedAtEnd)
        : null;
    if (dto.publishedAtStart || dto.publishedAtEnd)
      assertPeriod(publishedAt, unpublishedAt);
    return this.prisma.content.update({
      where: { id },
      data: {
        title: dto.title,
        synopsis: dto.synopsis,
        thumbnailUrl: dto.coverPath,
        ageRating: dto.ageRating,
        publishedAt,
        unpublishedAt,
        ...(dto.artist !== undefined && {
          creatorId: (await this.creatorFor(dto.artist))?.id ?? null,
        }),
      },
      include: { creator: true },
    });
  }

  /**
   * Extrait l'ID (11 caractères) d'une URL YouTube (watch, youtu.be, embed,
   * shorts, live). Lève une 400 si l'URL n'est pas exploitable.
   */
  private parseYoutubeId(url: string): string {
    const patterns = [
      /[?&]v=([A-Za-z0-9_-]{11})/,
      /youtu\.be\/([A-Za-z0-9_-]{11})/,
      /youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]{11})/,
      /youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/,
      /youtube\.com\/live\/([A-Za-z0-9_-]{11})/,
    ];
    for (const re of patterns) {
      const m = url.match(re);
      if (m) return m[1];
    }
    throw new BadRequestException(
      "Impossible d'extraire l'ID de la vidéo YouTube."
    );
  }

  async createContent(dto: CreateContentDto) {
    const youtubeId = dto.youtubeUrl
      ? this.parseYoutubeId(dto.youtubeUrl)
      : null;
    if (!youtubeId && !dto.mediaPath) {
      throw new BadRequestException(
        "Fournir un fichier média ou un lien YouTube."
      );
    }

    // Les fichiers doivent réellement exister avant d'enregistrer la fiche.
    if (!youtubeId) this.assertStored(dto.mediaPath);
    this.assertStored(dto.coverPath);

    const contentType = dto.type === "Audio / Podcast" ? "AUDIO" : "VIDEO";
    const publishedAt = dto.publishedAtStart
      ? firstMoment(dto.publishedAtStart)
      : new Date();
    const unpublishedAt = dto.publishedAtEnd
      ? afterDay(dto.publishedAtEnd)
      : null;
    assertPeriod(publishedAt, unpublishedAt);
    const mediaUrl = youtubeId ? null : dto.mediaPath;
    if (contentType === "VIDEO" && mediaUrl && !mediaUrl.endsWith(".mp4")) {
      throw new BadRequestException("Une vidéo doit être au format MP4.");
    }
    if (dto.section !== undefined && contentType !== "AUDIO") {
      throw new BadRequestException(
        "Les rubriques DjeliSon sont réservées à l’audio."
      );
    }
    const genre =
      dto.section !== undefined
        ? await this.audioGenre(
            { section: dto.section, category: dto.category },
            youtubeId
          )
        : (await this.prisma.genre.findFirst({
            where: { slug: dto.category },
          })) || (await this.prisma.genre.findFirst());
    if (!genre) throw new BadRequestException("Genre introuvable.");
    const slug =
      dto.title
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-") +
      "-" +
      Date.now();
    const creator = await this.creatorFor(dto.artist);
    const coverUrl = dto.coverPath
      ? dto.coverPath
      : youtubeId
      ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`
      : "/assets/empire_mali.png";

    const content = await this.prisma.content.create({
      data: {
        title: dto.title,
        slug: slug,
        type: contentType,
        format: "SINGLE",
        synopsis: dto.synopsis || "",
        thumbnailUrl: coverUrl,
        trailerCfId: mediaUrl, // fichier du volume ; null pour YouTube
        youtubeId: youtubeId,
        // Un contenu YouTube est du gratuit/promo : jamais derrière le péage.
        isPremium: youtubeId ? false : undefined,
        categoryId: genre.categoryId,
        genreId: genre.id,
        creatorId: creator?.id,
        ageRating: dto.ageRating,
        publishedAt,
        unpublishedAt,
        isActive: true,
      },
    });

    // Épisode unique uniquement pour un média stocké. Un contenu YouTube est
    // lu directement via content.youtubeId (pas de /stream/token).
    if (mediaUrl) {
      await this.prisma.episode.create({
        data: {
          contentId: content.id,
          title: dto.title,
          episodeNumber: 1,
          seasonNumber: 1,
          duration: 0,
          cfStreamId: mediaUrl,
        },
      });
    }

    return content;
  }
}
