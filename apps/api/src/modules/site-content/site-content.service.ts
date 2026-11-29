import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EDITABLE_CONTENT_KEYS } from './site-content.keys';

export type ContentOverrides = Record<string, { ru: string | null; ky: string | null }>;

export interface ContentEntryInput {
  ru?: string | null;
  ky?: string | null;
}

const MAX_LENGTH = 600;

@Injectable()
export class SiteContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Изменённые тексты: ключ → { ru, ky }. Пустые значения означают «по умолчанию». */
  async overrides(): Promise<ContentOverrides> {
    const rows = await this.prisma.siteContent.findMany();
    const result: ContentOverrides = {};
    for (const row of rows) {
      if (row.ru || row.ky) result[row.key] = { ru: row.ru, ky: row.ky };
    }
    return result;
  }

  async save(
    entries: Record<string, ContentEntryInput>,
    actor: { id: string; ip?: string },
  ): Promise<ContentOverrides> {
    const allowed = new Set<string>(EDITABLE_CONTENT_KEYS);
    const keys = Object.keys(entries);
    const unknown = keys.filter((key) => !allowed.has(key));
    if (unknown.length) {
      throw new BadRequestException(`Unknown content keys: ${unknown.join(', ')}`);
    }

    const clean = (value: string | null | undefined): string | null => {
      const text = (value ?? '').trim();
      if (text.length > MAX_LENGTH) {
        throw new BadRequestException(`Text is longer than ${MAX_LENGTH} characters`);
      }
      return text || null;
    };

    const before = await this.overrides();
    await this.prisma.$transaction(
      keys.map((key) => {
        const ru = clean(entries[key].ru);
        const ky = clean(entries[key].ky);
        return ru || ky
          ? this.prisma.siteContent.upsert({
              where: { key },
              create: { key, ru, ky },
              update: { ru, ky },
            })
          : this.prisma.siteContent.deleteMany({ where: { key } });
      }),
    );
    const after = await this.overrides();
    await this.audit.log({
      actorId: actor.id,
      action: 'site-content.update',
      entityType: 'site-content',
      entityId: 'home',
      oldData: before,
      newData: after,
      ipAddress: actor.ip,
    });
    return after;
  }
}
