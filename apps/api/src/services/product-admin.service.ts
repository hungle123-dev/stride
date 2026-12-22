import type { Page } from '../models/page.ts'
import { toPage } from '../models/page.ts'
import { findCategoryIdBySlug } from '../repositories/category.repository.ts'
import {
  countAdminProducts,
  findAdminProductById,
  findAdminProducts,
  insertProduct,
  SlugTakenError,
  updateProductById,
  type AdminProductDetailRow,
  type AdminProductSummaryRow,
} from '../repositories/product-admin.repository.ts'
import { findSportIdsBySlugs } from '../repositories/sport.repository.ts'
import { AppError } from '../utils/app-error.ts'
import type {
  AdminProductListQuery,
  CreateProductInput,
  UpdateProductInput,
} from '../validators/product-admin.schema.ts'

export type AdminProductSummary = Omit<AdminProductSummaryRow, '_count'> & { colorwayCount: number }
export type AdminProductDetail = Omit<AdminProductDetailRow, 'sports'> & {
  sports: { slug: string; name: string }[]
}

/** Danh sách cho trang quản trị: có cả sản phẩm ẩn, mới tạo trước (FR-ADM-01). */
export async function listAdminProducts(
  query: AdminProductListQuery,
): Promise<Page<AdminProductSummary>> {
  const { q, page, limit } = query
  const [total, rows] = await Promise.all([
    countAdminProducts(q),
    findAdminProducts(q, { skip: (page - 1) * limit, take: limit }),
  ])
  const data = rows.map(({ _count, ...row }) => ({ ...row, colorwayCount: _count.colorways }))
  return toPage(data, { page, limit }, total)
}

export async function getAdminProduct(id: string): Promise<AdminProductDetail> {
  const row = await findAdminProductById(id)
  if (row === null) throw new AppError('NOT_FOUND', 404, { detail: 'Không tìm thấy sản phẩm' })
  return { ...row, sports: row.sports.map(({ sport }) => sport) }
}

/** FR-ADM-01, 02: slug duy nhất; danh mục và môn phải có thật. */
export async function createProduct(input: CreateProductInput): Promise<AdminProductDetail> {
  const { category, sports, description, ...product } = input
  const categoryId = await resolveCategory(category)
  const sportIds = await resolveSports(sports)
  const id = await slugChecked(() =>
    insertProduct({ ...product, description: description ?? null, categoryId, sportIds }),
  )
  return getAdminProduct(id)
}

/** Ẩn hoặc hiện bằng `isActive`; không có xoá (FR-ADM-01: đơn cũ vẫn trỏ tới sản phẩm). */
export async function updateProduct(
  id: string,
  input: UpdateProductInput,
): Promise<AdminProductDetail> {
  await getAdminProduct(id)
  const { category, sports, ...changes } = input
  const categoryId = category === undefined ? undefined : await resolveCategory(category)
  const sportIds = sports === undefined ? undefined : await resolveSports(sports)
  await slugChecked(() =>
    updateProductById(id, {
      ...changes,
      ...(categoryId !== undefined && { categoryId }),
      ...(sportIds !== undefined && { sportIds }),
    }),
  )
  return getAdminProduct(id)
}

// Slug danh mục, môn sai là lỗi của người nhập: 400 chỉ đúng ô, như lỗi Zod
const invalidField = (path: string, message: string) =>
  new AppError('VALIDATION_ERROR', 400, {
    detail: 'Tham số không hợp lệ',
    errors: [{ path, message }],
  })

async function resolveCategory(slug: string): Promise<string> {
  const id = await findCategoryIdBySlug(slug)
  if (id === null) throw invalidField('category', 'Danh mục không tồn tại')
  return id
}

async function resolveSports(slugs: string[]): Promise<string[]> {
  const unique = [...new Set(slugs)]
  const ids = await findSportIdsBySlugs(unique)
  if (ids.length !== unique.length) throw invalidField('sports', 'Có môn thể thao không tồn tại')
  return ids
}

async function slugChecked<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write()
  } catch (error) {
    if (error instanceof SlugTakenError) {
      throw new AppError('SLUG_TAKEN', 409, {
        detail: 'Slug này đã có sản phẩm khác dùng',
        errors: [{ path: 'slug', message: 'Slug đã được dùng' }],
      })
    }
    throw error
  }
}
