import { Module } from "@nestjs/common";
import { CatalogController } from "./catalog.controller";
import { CatalogService } from "./catalog.service";
import { StreamController } from "./stream.controller";
import { MediaController } from "./media.controller";

@Module({
  imports: [],
  controllers: [CatalogController, StreamController, MediaController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
