import service from '@/api/common/axios-voyagerss'
import type { LocaleText } from '../utils/shop-format'

export type VariantKind = 'FILE' | 'KIT'
export type ProductStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'

export interface ShopVariant {
  id?: number
  sku: string
  kind: VariantKind
  name: Record<string, string>
  /** 통화코드 → 최소 통화 단위 정수 */
  prices: Record<string, number>
  stock: number | null
  weightG: number | null
  active: boolean
  sortOrder: number
}

export interface ShopProduct {
  id: number
  slug: string
  status: ProductStatus
  name: Record<string, string>
  summary: LocaleText
  description: LocaleText
  images: string[] | null
  specs: { key: string; value: string }[] | null
  bom: { name: string; qty: number; spec?: string }[] | null
  files: { name: string; format: string; version?: string; license?: string }[] | null
  sortOrder: number
  variants: ShopVariant[]
}

export type ShopProductInput = Omit<ShopProduct, 'id'>

export const fetchProducts = async () => (await service.get<ShopProduct[]>('/shop/products')).data
export const fetchProduct = async (slug: string) => (await service.get<ShopProduct>(`/shop/products/${encodeURIComponent(slug)}`)).data

export const adminFetchProducts = async () => (await service.get<ShopProduct[]>('/shop/admin/products')).data
export const adminFetchProduct = async (id: number) => (await service.get<ShopProduct>(`/shop/admin/products/${id}`)).data
export const adminCreateProduct = async (body: ShopProductInput) => (await service.post<ShopProduct>('/shop/admin/products', body)).data
export const adminUpdateProduct = async (id: number, body: ShopProductInput) => (await service.put<ShopProduct>(`/shop/admin/products/${id}`, body)).data
