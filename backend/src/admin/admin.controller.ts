import {
  Controller,
  Get,
  Patch,
  Param,
  Delete,
  Post,
  Body,
  UseGuards,
  Inject,
} from "@nestjs/common";
import { AdminService } from "./admin.service";
import { CACHE_MANAGER } from "@nestjs/cache-manager";
import { Cache } from "cache-manager";
import { JwtAuthGuard, RolesGuard, Roles } from "../auth/access";
import { SignUploadDto } from "./dto/sign-upload.dto";
import { CreateContentDto } from "./dto/create-content.dto";
import { ClassifyAudioDto } from "./dto/classify-audio.dto";
import { djelisonSections } from "../catalog/public";

@Controller("admin")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN", "SUPERADMIN")
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache
  ) {}

  @Get("dashboard")
  async getDashboardStats() {
    return this.adminService.getDashboardStats();
  }

  @Get("contents")
  async getAllContents() {
    return this.adminService.getAllContents();
  }

  @Get("contents/:id/stats")
  async getContentStats(@Param("id") id: string) {
    return this.adminService.getContentStats(id);
  }

  private async purgeCatalogCache() {
    try {
      if (typeof (this.cacheManager as any).reset === "function") {
        await (this.cacheManager as any).reset();
      } else {
        await Promise.all(
          [
            "catalog_home_feed",
            "/api/v1/catalog/home",
            "/api/v1/catalogue/home",
            "/api/v1/catalog/featured",
            "/api/v1/catalogue/featured",
          ].map((key) => this.cacheManager.del(key))
        );
      }
    } catch (_) {
      // Ignorer si le cache n'a pas pu être vidé
    }
  }

  @Get("djelison/sections")
  getDjelisonSections() {
    return djelisonSections;
  }

  @Patch("contents/:id/classification")
  async classify(@Param("id") id: string, @Body() dto: ClassifyAudioDto) {
    const result = await this.adminService.classify(id, dto);
    await this.purgeCatalogCache();
    return result;
  }

  @Patch("contents/:id/toggle")
  async toggleContentStatus(@Param("id") id: string) {
    const result = await this.adminService.toggleContentStatus(id);
    await this.purgeCatalogCache();
    return result;
  }

  @Delete("contents/:id")
  async deleteContent(@Param("id") id: string) {
    const result = await this.adminService.deleteContent(id);
    await this.purgeCatalogCache();
    return result;
  }

  // Étape 1 : le client demande une URL signée puis téléverse le fichier
  // directement vers Supabase Storage (le binaire ne passe pas par l'API).
  @Post("uploads/sign")
  async signUpload(@Body() dto: SignUploadDto) {
    return this.adminService.createSignedUpload(dto);
  }

  // Étape 2 : le client envoie uniquement les métadonnées + les chemins des
  // objets déjà téléversés. L'API vérifie leur présence avant d'enregistrer.
  @Post("contents")
  async createContent(@Body() dto: CreateContentDto) {
    const result = await this.adminService.createContent(dto);
    await this.purgeCatalogCache();
    return result;
  }
}
