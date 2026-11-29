import { Module } from '@nestjs/common';
import { AdminSiteContentController, SiteContentController } from './site-content.controller';
import { SiteContentService } from './site-content.service';

@Module({
  controllers: [SiteContentController, AdminSiteContentController],
  providers: [SiteContentService],
})
export class SiteContentModule {}
