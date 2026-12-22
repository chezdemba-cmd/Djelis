import {
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from "class-validator";

// Références renvoyées par /admin/uploads. On rejette tout le reste pour éviter
// qu'un contenu pointe vers un fichier arbitraire.
const MEDIA_REF = /^volume:[a-f0-9]{64}\.(mp3|m4a|wav|mp4)$/;
export const COVER_REF = /^volume:[a-f0-9]{64}\.(png|jpg|webp)$/;

// URL YouTube acceptée (l'ID exact est extrait côté service).
const YOUTUBE_URL =
  /^https?:\/\/(www\.|m\.)?(youtube\.com|youtube-nocookie\.com|youtu\.be)\/.+/i;

// Jours au format AAAA-MM-JJ, en temps universel. Le dernier jour est inclus.
export const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const AGE_RATINGS = ["G", "12+", "16+", "18+"];

export class CreateContentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  artist?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  type?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  section?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  synopsis?: string;

  @IsOptional()
  @IsIn(AGE_RATINGS)
  ageRating?: string;

  @IsOptional()
  @Matches(DAY, { message: "Date de début invalide." })
  @IsISO8601({ strict: true })
  publishedAtStart?: string;

  @IsOptional()
  @Matches(DAY, { message: "Date de fin invalide." })
  @IsISO8601({ strict: true })
  publishedAtEnd?: string;

  // Source A : fichier envoyé sur le serveur. Requis sauf si une URL
  // YouTube est fournie.
  @ValidateIf((o) => !o.youtubeUrl)
  @IsString()
  @Matches(MEDIA_REF, { message: "mediaPath invalide." })
  mediaPath?: string;

  // Source B : lien YouTube (contenu gratuit/promo). Requis sauf si un
  // mediaPath est fourni.
  @ValidateIf((o) => !o.mediaPath)
  @IsString()
  @MaxLength(300)
  @Matches(YOUTUBE_URL, { message: "Lien YouTube invalide." })
  youtubeUrl?: string;

  @IsOptional()
  @IsString()
  @Matches(COVER_REF, { message: "coverPath invalide." })
  coverPath?: string;
}
