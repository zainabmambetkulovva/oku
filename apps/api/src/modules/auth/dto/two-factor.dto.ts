import { IsString, IsUUID, Length, MaxLength, MinLength } from 'class-validator';

export class VerifyLoginCodeDto {
  @IsUUID()
  challengeId: string;

  /** Шесть цифр из Telegram */
  @IsString()
  @Length(6, 6)
  code: string;
}

export class UnlinkTelegramDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  password: string;
}
