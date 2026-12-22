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
  PayloadTooLargeException,
  Put,
  Query,
  Req,
} from "@nestjs/common";
import { AdminService } from "./admin.service";
import { CACHE_MANAGER } from "@nestjs/cache-manager";
import { Cache } from "cache-manager";
import { JwtAuthGuard, RolesGuard, Roles } from "../auth/access";
import { Throttle } from "@nestjs/throttler";
import type { Request } from "express";
import { StartUploadDto } from "./dto/start-upload.dto";
import { UpdateContentDto } from "./dto/update-content.dto";
import { CreateContentDto } from "./dto/create-content.dto";
import { ClassifyAudioDto } from "./dto/classify-audio.dto";
import {
  CHUNK_BYTES,
  djelisonSections,
  startUpload,
  writeChunk,
} from "../catalog/public";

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

  @Patch("contents/:id")
  async updateContent(@Param("id") id: string, @Body() dto: UpdateContentDto) {
    const result = await this.adminService.updateContent(id, dto);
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

  // Étape 1 : annoncer le fichier, puis l’envoyer par morceaux d’un mégaoctet.
  @Post("uploads")
  startUpload(@Body() dto: StartUploadDto) {
    return startUpload(dto.kind, dto.size);
  }

  @Throttle({ default: { limit: 600, ttl: 60000 } })
  @Put("uploads/:id")
  async uploadChunk(
    @Param("id") id: string,
    @Query("offset") offset: string,
    @Req() req: Request
  ) {
    const chunks: Buffer[] = [];
    let length = 0;
    for await (const chunk of req) {
      length += chunk.length;
      if (length > CHUNK_BYTES) throw new PayloadTooLargeException();
      chunks.push(chunk);
    }
    return writeChunk(id, Number(offset || NaN), Buffer.concat(chunks));
  }

  // Étape 2 : enregistrer la fiche avec les références des fichiers reçus.
  @Post("contents")
  async createContent(@Body() dto: CreateContentDto) {
    const result = await this.adminService.createContent(dto);
    await this.purgeCatalogCache();
    return result;
  }
}
