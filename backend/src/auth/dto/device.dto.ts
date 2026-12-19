import { IsOptional, IsString, MaxLength } from "class-validator";

/** Shared device fields remain visible to Nest's runtime validation. */
export class DeviceDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  deviceUuid?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  deviceName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  os?: string;
}
