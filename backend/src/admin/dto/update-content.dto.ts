import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from "class-validator";
import { COVER_REF } from "./create-content.dto";

/** Seuls les champs envoyés sont modifiés. Un artiste vide retire l’artiste. */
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
  @Matches(COVER_REF, { message: "coverPath invalide." })
  coverPath?: string;
}
