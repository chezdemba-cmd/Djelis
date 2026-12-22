import { IsNotEmpty, IsString, MaxLength } from "class-validator";

export class ClassifyAudioDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  section: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  category: string;
}
