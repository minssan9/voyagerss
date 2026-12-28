import { HttpStatus, Injectable } from '@nestjs/common';
import { shopPrisma as prisma } from '../../../config/prisma';
import { I18nHttpException } from '../../common/i18n-http.exception';

export const PRODUCT_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'];
export const VARIANT_KINDS = ['FILE', 'KIT'];
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CURRENCY_RE = /^[A-Z]{3}$/;

type LocaleText = Record<string, string>;
export interface VariantInput {
  id?: number;
  sku: string;
  kind: string;
  name: LocaleText;
  prices: Record<string, number>;
  stock?: number | null;
  weightG?: number | null;
  active?: boolean;
  sortOrder?: number;
}
export interface ProductInput {
  slug: string;
  status: string;
  name: LocaleText;
  summary?: LocaleText | null;
  description?: LocaleText | null;
  images?: string[] | null;
  specs?: { key: string; value: string }[] | null;
  bom?: { name: string; qty: number; spec?: string }[] | null;
  files?: { name: string; format: string; version?: string; license?: string }[] | null;
  sortOrder?: number;
  variants: VariantInput[];
}

const bad = (key: string): never => {
  throw new I18nHttpException(`shop.invalid.${key}`, HttpStatus.BAD_REQUEST);
};
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isInt = (v: unknown, min: number): v is number => Number.isInteger(v) && (v as number) >= min;

function localeText(v: unknown, key: string, required: boolean): LocaleText | null {
  if (v == null) return required ? bad(key) : null;
  if (!isObj(v) || !Object.values(v).every((x) => typeof x === 'string')) return bad(key);
  const out = v as LocaleText;
  // 모든 화면이 en 으로 폴백하므로 필수 텍스트는 en 이 있어야 한다
  if (required && !out.en?.trim()) return bad(key);
  return out;
}

/** 관리자 입력 검증 — 신뢰 경계이므로 JSON 컬럼에 들어갈 모양을 모두 확인한다 */
export function parseProductInput(raw: unknown): ProductInput {
  if (!isObj(raw)) return bad('body');
  const slug = String(raw.slug ?? '');
  if (!SLUG_RE.test(slug) || slug.length > 100) bad('slug');
  const status = String(raw.status ?? 'DRAFT');
  if (!PRODUCT_STATUSES.includes(status)) bad('status');
  const name = localeText(raw.name, 'name', true) as LocaleText;
  const summary = localeText(raw.summary, 'summary', false);
  const description = localeText(raw.description, 'description', false);

  const images = raw.images ?? null;
  if (images !== null && !(Array.isArray(images) && images.every((u) => typeof u === 'string' && /^(https:\/\/|\/)/.test(u)))) bad('images');
  const specs = raw.specs ?? null;
  if (specs !== null && !(Array.isArray(specs) && specs.every((s) => isObj(s) && typeof s.key === 'string' && typeof s.value === 'string'))) bad('specs');
  const bom = raw.bom ?? null;
  if (bom !== null && !(Array.isArray(bom) && bom.every((b) => isObj(b) && typeof b.name === 'string' && isInt(b.qty, 1)))) bad('bom');
  const files = raw.files ?? null;
  if (files !== null && !(Array.isArray(files) && files.every((f) => isObj(f) && typeof f.name === 'string' && typeof f.format === 'string'))) bad('files');
  if (raw.sortOrder != null && !isInt(raw.sortOrder, 0)) bad('sortOrder');

  const variantsRaw = raw.variants;
  if (!Array.isArray(variantsRaw)) return bad('variants');
  const skus = new Set<string>();
  const variants = variantsRaw.map((v): VariantInput => {
    if (!isObj(v)) return bad('variant');
    const sku = String(v.sku ?? '');
    if (!/^[A-Za-z0-9._-]{1,64}$/.test(sku) || skus.has(sku)) bad('sku');
    skus.add(sku);
    const kind = String(v.kind);
    if (!VARIANT_KINDS.includes(kind)) bad('kind');
    const prices = v.prices;
    if (!isObj(prices) || !Object.keys(prices).length || !Object.entries(prices).every(([c, a]) => CURRENCY_RE.test(c) && isInt(a, 1))) bad('prices');
    // 재고는 키트만 의미가 있다. FILE 은 항상 null
    const stock = kind === 'KIT' ? (v.stock ?? 0) : null;
    if (stock !== null && !isInt(stock, 0)) bad('stock');
    if (v.weightG != null && !isInt(v.weightG, 1)) bad('weight');
    if (v.id != null && !isInt(v.id, 1)) bad('variantId');
    return {
      id: v.id as number | undefined,
      sku,
      kind,
      name: localeText(v.name, 'variantName', true) as LocaleText,
      prices: prices as Record<string, number>,
      stock: stock as number | null,
      weightG: (v.weightG as number | null | undefined) ?? null,
      active: v.active !== false,
      sortOrder: isInt(v.sortOrder, 0) ? v.sortOrder : 0,
    };
  });
  if (status === 'PUBLISHED' && !variants.some((v) => v.active)) bad('noVariant');

  return { slug, status, name, summary, description, images: images as string[] | null, specs: specs as ProductInput['specs'], bom: bom as ProductInput['bom'], files: files as ProductInput['files'], sortOrder: (raw.sortOrder as number | undefined) ?? 0, variants };
}

const productData = (p: ProductInput) => ({
  slug: p.slug, status: p.status, name: p.name, summary: p.summary ?? undefined, description: p.description ?? undefined,
  images: p.images ?? undefined, specs: p.specs ?? undefined, bom: p.bom ?? undefined, files: p.files ?? undefined, sortOrder: p.sortOrder ?? 0,
});

@Injectable()
export class ShopCatalogService {
  /** 공개 목록: 판매 중 상품 + 활성 구성 */
  listPublished() {
    return prisma.shopProduct.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: [{ sortOrder: 'asc' }, { id: 'desc' }],
      include: { variants: { where: { active: true }, orderBy: { sortOrder: 'asc' } } },
    });
  }

  async getPublished(slug: string) {
    const row = await prisma.shopProduct.findFirst({
      where: { slug, status: 'PUBLISHED' },
      include: { variants: { where: { active: true }, orderBy: { sortOrder: 'asc' } } },
    });
    if (!row) throw new I18nHttpException('shop.notFound', HttpStatus.NOT_FOUND);
    return row;
  }

  listAll() {
    return prisma.shopProduct.findMany({ orderBy: [{ sortOrder: 'asc' }, { id: 'desc' }], include: { variants: { orderBy: { sortOrder: 'asc' } } } });
  }

  async getById(id: number) {
    const row = await prisma.shopProduct.findUnique({ where: { id }, include: { variants: { orderBy: { sortOrder: 'asc' } } } });
    if (!row) throw new I18nHttpException('shop.notFound', HttpStatus.NOT_FOUND);
    return row;
  }

  async create(raw: unknown) {
    const p = parseProductInput(raw);
    await this.assertUnique(p);
    return prisma.shopProduct.create({
      data: { ...productData(p), variants: { create: p.variants.map(({ id: _id, ...v }) => v) } },
      include: { variants: true },
    });
  }

  async update(id: number, raw: unknown) {
    const p = parseProductInput(raw);
    const current = await this.getById(id);
    await this.assertUnique(p, id);
    const ownIds = new Set(current.variants.map((v) => v.id));
    if (p.variants.some((v) => v.id != null && !ownIds.has(v.id))) throw new I18nHttpException('shop.invalid.variantId', HttpStatus.BAD_REQUEST);
    const keep = new Set(p.variants.map((v) => v.id).filter((x): x is number => x != null));
    await prisma.$transaction([
      // 구성은 삭제하지 않고 비활성화한다 (이후 주문이 참조할 수 있음)
      prisma.shopVariant.updateMany({ where: { productId: id, id: { notIn: [...keep] } }, data: { active: false } }),
      prisma.shopProduct.update({ where: { id }, data: productData(p) }),
      ...p.variants.map(({ id: vid, ...v }) =>
        vid != null
          ? prisma.shopVariant.update({ where: { id: vid }, data: v })
          : prisma.shopVariant.create({ data: { ...v, productId: id } }),
      ),
    ]);
    return this.getById(id);
  }

  /** slug / sku 중복은 DB unique 오류 대신 400 으로 알려준다 */
  private async assertUnique(p: ProductInput, selfId?: number) {
    const slugRow = await prisma.shopProduct.findUnique({ where: { slug: p.slug } });
    if (slugRow && slugRow.id !== selfId) throw new I18nHttpException('shop.invalid.slugTaken', HttpStatus.CONFLICT);
    const skuRows = await prisma.shopVariant.findMany({ where: { sku: { in: p.variants.map((v) => v.sku) } } });
    const clash = skuRows.find((r) => r.productId !== selfId || !p.variants.some((v) => v.id === r.id));
    if (clash) throw new I18nHttpException('shop.invalid.skuTaken', HttpStatus.CONFLICT);
  }
}
