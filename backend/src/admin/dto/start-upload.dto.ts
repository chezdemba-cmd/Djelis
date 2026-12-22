import { IsIn, IsInt, Min } from "class-validator";

export class StartUploadDto {
  @IsIn(["media", "cover"])
  kind: "media" | "cover";

  /** Taille totale en octets. Le maximum dépend du type de fichier. */
  @IsInt()
  @Min(1)
  size: number;
}
