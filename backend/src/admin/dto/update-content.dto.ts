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
import { AGE_RATINGS, COVER_REF, DAY } from "./create-content.dto";

/** Seuls les champs envoyés sont modifiés. Vide retire l’artiste ou la date de fin. */
export class UpdateContentDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  artist?: string;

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

  @ValidateIf(
    (dto) => dto.publishedAtEnd !== undefined && dto.publishedAtEnd !== ""
  )
  @Matches(DAY, { message: "Date de fin invalide." })
  @IsISO8601({ strict: true })
  publishedAtEnd?: string;

  @IsOptional()
  @Matches(COVER_REF, { message: "coverPath invalide." })
  coverPath?: string;
}
