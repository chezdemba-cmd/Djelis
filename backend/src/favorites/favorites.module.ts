import { AuthModule } from "../auth/auth.module";
import { Module } from "@nestjs/common";
import { FavoritesController } from "./favorites.controller";

@Module({
  imports: [AuthModule],
  controllers: [FavoritesController],
})
export class FavoritesModule {}
