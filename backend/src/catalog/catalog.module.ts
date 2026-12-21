import { AuthModule } from "../auth/auth.module";
import { Module } from "@nestjs/common";
import { CatalogController } from "./catalog.controller";
import { CatalogService } from "./catalog.service";
import { StreamController } from "./stream.controller";
import { MediaController } from "./media.controller";

@Module({
  imports: [AuthModule],
  controllers: [CatalogController, StreamController, MediaController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
