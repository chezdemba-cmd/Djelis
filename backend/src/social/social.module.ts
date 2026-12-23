import { Module } from "@nestjs/common";
import { BufferClient } from "./buffer.client";
import { SocialService } from "./social.service";

@Module({ providers: [BufferClient, SocialService] })
export class SocialModule {}
