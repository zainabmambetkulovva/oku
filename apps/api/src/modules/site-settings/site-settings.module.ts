import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Ip,
  Module,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsObject } from 'class-validator';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { StorageService } from '../storage/storage.service';

export const THEMES = ['auto', 'off', 'newyear', 'ramadan'] as const;
export type Theme = (typeof THEMES)[number];

/** Все настройки; пустая строка — «по умолчанию». */
export interface SiteSettings {
  siteName: string;
  logoKey: string;
  primaryColor: string;
  backgroundColor: string;
  theme: Theme;
  holidayImageKey: string;
}

const DEFAULTS: SiteSettings = {
  siteName: '',
  logoKey: '',
  primaryColor: '',
  backgroundColor: '',
  theme: 'auto',
  holidayImageKey: '',
};

const HEX = /^#[0-9a-fA-F]{6}$/;

class SaveSettingsDto {
  @IsObject()
  settings: Record<string, unknown>;
}

@Injectable()
export class SiteSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  async all(): Promise<SiteSettings> {
    const rows = await this.prisma.siteSetting.findMany();
    const result: SiteSettings = { ...DEFAULTS };
    for (const row of rows) {
      if (row.key in DEFAULTS) (result as unknown as Record<string, string>)[row.key] = row.value;
    }
    if (!THEMES.includes(result.theme)) result.theme = 'auto';
    return result;
  }

  /** Для сайта: ключи файлов заменены на готовые ссылки. */
  async publicSettings() {
    const { logoKey, holidayImageKey, ...rest } = await this.all();
    return {
      ...rest,
      logoUrl: this.storage.publicUrl(logoKey || null),
      holidayImageUrl: this.storage.publicUrl(holidayImageKey || null),
    };
  }

  async save(input: Record<string, unknown>, actor: { id: string; ip?: string }) {
    const next: Partial<SiteSettings> = {};
    for (const [key, raw] of Object.entries(input)) {
      if (!(key in DEFAULTS)) throw new BadRequestException(`Unknown setting: ${key}`);
      const value = typeof raw === 'string' ? raw.trim() : '';
      switch (key) {
        case 'siteName':
          if (value.length > 40) throw new BadRequestException('Site name is too long');
          break;
        case 'primaryColor':
        case 'backgroundColor':
          if (value && !HEX.test(value)) throw new BadRequestException(`${key} must be #rrggbb`);
          break;
        case 'theme':
          if (!THEMES.includes(value as Theme)) throw new BadRequestException('Unknown theme');
          break;
        case 'logoKey':
          if (value) await this.storage.assertUploaded(value, 'site-logo');
          break;
        case 'holidayImageKey':
          if (value) await this.storage.assertUploaded(value, 'site-banner');
          break;
      }
      (next as Record<string, string>)[key] = value;
    }

    const before = await this.all();
    await this.prisma.$transaction(
      Object.entries(next).map(([key, value]) =>
        value
          ? this.prisma.siteSetting.upsert({
              where: { key },
              create: { key, value },
              update: { value },
            })
          : this.prisma.siteSetting.deleteMany({ where: { key } }),
      ),
    );
    const after = await this.all();
    await this.audit.log({
      actorId: actor.id,
      action: 'site-settings.update',
      entityType: 'site-settings',
      entityId: 'site',
      oldData: before,
      newData: after,
      ipAddress: actor.ip,
    });
    return after;
  }
}

@ApiTags('site settings')
@Public()
@Controller('site-settings')
export class SiteSettingsController {
  constructor(private readonly settings: SiteSettingsService) {}

  @Get()
  get() {
    return this.settings.publicSettings();
  }
}

@ApiTags('admin / site settings')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/site-settings')
export class AdminSiteSettingsController {
  constructor(private readonly settings: SiteSettingsService) {}

  @Get()
  get() {
    return this.settings.all();
  }

  @Put()
  async save(@Body() dto: SaveSettingsDto, @AuthUser() user: AuthenticatedUser, @Ip() ip: string) {
    await this.settings.save(dto.settings, { id: user.id, ip });
    return this.settings.all();
  }
}

@Module({
  controllers: [SiteSettingsController, AdminSiteSettingsController],
  providers: [SiteSettingsService],
})
export class SiteSettingsModule {}
