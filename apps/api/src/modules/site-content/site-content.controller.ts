import { Body, Controller, Get, Ip, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsObject } from 'class-validator';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ContentEntryInput, SiteContentService } from './site-content.service';

class SaveContentDto {
  @IsObject()
  entries: Record<string, ContentEntryInput>;
}

@ApiTags('site content')
@Controller('site-content')
export class SiteContentController {
  constructor(private readonly content: SiteContentService) {}

  /** Тексты главной, изменённые в админке. Сайт подставляет их поверх переводов. */
  @Public()
  @Get()
  overrides() {
    return this.content.overrides();
  }
}

@ApiTags('admin / site content')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/site-content')
export class AdminSiteContentController {
  constructor(private readonly content: SiteContentService) {}

  @Get()
  overrides() {
    return this.content.overrides();
  }

  @Put()
  save(@Body() dto: SaveContentDto, @AuthUser() user: AuthenticatedUser, @Ip() ip: string) {
    return this.content.save(dto.entries, { id: user.id, ip });
  }
}
