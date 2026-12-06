import { HttpStatus, Injectable } from '@nestjs/common';
import { consultingPrisma as prisma } from '../../../config/prisma';
import { I18nHttpException } from '../../common/i18n-http.exception';

export const CONTENT_LOCALES = ['ko', 'en', 'ja'];
// main.ts json body limit(1mb) 이내
const MAX_CONTENT_BYTES = 900 * 1024;

/**
 * 컨설팅 사이트 문구 (i18n `consulting` 네임스페이스) — locale 별 JSON 을 DB 에 저장
 * 프론트는 번들 JSON 을 기본값으로 두고 DB 값을 덮어쓴다.
 */
@Injectable()
export class ConsultingContentService {
  private readonly cache = new Map<string, Record<string, unknown> | null>();

  private checkLocale(locale: string) {
    if (!CONTENT_LOCALES.includes(locale)) {
      throw new I18nHttpException('consulting.content.invalidLocale', HttpStatus.BAD_REQUEST);
    }
  }

  async get(locale: string): Promise<Record<string, unknown> | null> {
    this.checkLocale(locale);
    if (this.cache.has(locale)) return this.cache.get(locale)!;
    const row = await prisma.consultingContent.findUnique({ where: { locale } });
    const content = row ? JSON.parse(row.content) : null;
    this.cache.set(locale, content);
    return content;
  }

  async getMeta(locale: string) {
    this.checkLocale(locale);
    const row = await prisma.consultingContent.findUnique({ where: { locale } });
    return { locale, content: row ? JSON.parse(row.content) : null, updatedAt: row?.updatedAt ?? null, updatedBy: row?.updatedBy ?? null };
  }

  async save(locale: string, content: unknown, updatedBy: string) {
    this.checkLocale(locale);
    if (!content || typeof content !== 'object' || Array.isArray(content)) {
      throw new I18nHttpException('consulting.content.invalidJson', HttpStatus.BAD_REQUEST);
    }
    const json = JSON.stringify(content);
    if (Buffer.byteLength(json) > MAX_CONTENT_BYTES) {
      throw new I18nHttpException('consulting.content.tooLarge', HttpStatus.BAD_REQUEST);
    }
    await prisma.consultingContent.upsert({
      where: { locale },
      create: { locale, content: json, updatedBy },
      update: { content: json, updatedBy },
    });
    this.cache.delete(locale);
    return this.getMeta(locale);
  }

  /** DB 값 삭제 → 번들 기본 문구로 복귀 */
  async reset(locale: string) {
    this.checkLocale(locale);
    await prisma.consultingContent.deleteMany({ where: { locale } });
    this.cache.delete(locale);
    return { locale, content: null };
  }
}
