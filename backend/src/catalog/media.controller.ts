import {
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Query,
  Res,
} from "@nestjs/common";
import type { Response } from "express";
import { isCover, mediaPath, mediaRoot, validPlayback } from "./volume-media";

@Controller("media")
export class MediaController {
  @Get("covers/:file")
  cover(@Param("file") file: string, @Res() res: Response) {
    if (!isCover(file)) throw new NotFoundException();
    res.set("Cross-Origin-Resource-Policy", "cross-origin");
    res.sendFile(mediaPath(file), {
      root: mediaRoot,
      maxAge: "1y",
      immutable: true,
    });
  }

  @Get("play/:file")
  play(
    @Param("file") file: string,
    @Query("expires") expires: string,
    @Query("signature") signature: string,
    @Res() res: Response
  ) {
    res.set("Cache-Control", "private, no-store");
    if (!validPlayback(file, expires, signature))
      throw new ForbiddenException();
    res.set("Cross-Origin-Resource-Policy", "same-site");
    res.sendFile(mediaPath(file), { root: mediaRoot, cacheControl: false });
  }
}
