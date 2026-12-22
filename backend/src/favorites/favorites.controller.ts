import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import { PrismaService } from "../prisma.service";
import { JwtAuthGuard } from "../auth/access";
import { isKidsFriendly, stripMediaRefs, visibleNow } from "../catalog/public";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

@Controller("favorites")
@UseGuards(JwtAuthGuard)
export class FavoritesController {
  constructor(private prisma: PrismaService) {}

  // profile_id est obligatoire : pas de repli sur un profil arbitraire, sinon
  // les favoris d'un profil fuiteraient vers les autres profils du compte.
  private async resolveProfile(userId: string, profileId?: string) {
    if (!profileId) return null;
    return this.prisma.profile.findFirst({
      where: { id: profileId, userId },
    });
  }

  @Get()
  async list(@Req() req: any, @Query("profile_id") profileId?: string) {
    const profile = await this.resolveProfile(req.user.id, profileId);
    if (!profile) return [];

    const favorites = await this.prisma.favorite.findMany({
      where: { profileId: profile.id, content: visibleNow() },
      include: { content: true },
      orderBy: { createdAt: "desc" },
    });
    return favorites
      .filter((f) => !profile.isChild || isKidsFriendly(f.content.ageRating))
      .map((f) => stripMediaRefs(f.content));
  }

  @Post(":contentId")
  @HttpCode(HttpStatus.CREATED)
  async add(
    @Req() req: any,
    @Param("contentId") contentId: string,
    @Body("profile_id") profileId?: string
  ) {
    const profile = await this.resolveProfile(req.user.id, profileId);
    if (!profile) {
      return {
        success: false,
        message: "profile_id requis ou invalide.",
      };
    }

    const content = UUID.test(contentId)
      ? await this.prisma.content.findFirst({
          where: { id: contentId, ...visibleNow() },
          select: { ageRating: true },
        })
      : null;
    if (!content || (profile.isChild && !isKidsFriendly(content.ageRating))) {
      return { success: false, message: "Titre indisponible." };
    }

    await this.prisma.favorite.upsert({
      where: { profileId_contentId: { profileId: profile.id, contentId } },
      update: {},
      create: { profileId: profile.id, contentId },
    });
    return { success: true };
  }

  @Delete(":contentId")
  @HttpCode(HttpStatus.OK)
  async remove(
    @Req() req: any,
    @Param("contentId") contentId: string,
    @Query("profile_id") profileId?: string
  ) {
    const profile = await this.resolveProfile(req.user.id, profileId);
    if (!profile) {
      return {
        success: false,
        message: "profile_id requis ou invalide.",
      };
    }

    await this.prisma.favorite.deleteMany({
      where: { profileId: profile.id, contentId },
    });
    return { success: true };
  }
}
