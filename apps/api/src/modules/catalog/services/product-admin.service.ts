import { fieldError, notFound } from '../../../shared/infra/app-error.ts'
import { pageWindow, toPage, type Page } from '../../../shared/models/page.ts'
import {
  runInTransaction,
  UniqueViolationError,
  type Db,
} from '../../../shared/repositories/transaction.repository.ts'
import { uniqueConflict } from '../../../shared/services/unique-conflict.service.ts'
import { assertVersion } from '../../../shared/services/version-check.service.ts'
import { pickChanged, recordAudit } from '../../audit/index.ts'
import type {
  AdminProductListQuery,
  CreateProductInput,
  UpdateProductInput,
} from '../http/product-admin.schema.ts'
import { slugify } from '../models/slug.ts'
import { findCategoryIdBySlug } from '../repositories/category.repository.ts'
import { lockProductById } from '../repositories/colorway-admin.repository.ts'
import {
  countAdminProducts,
  findAdminProductById,
  findAdminProducts,
  insertProduct,
  updateProductById,
  type AdminProductDetailRow,
  type AdminProductSummaryRow,
} from '../repositories/product-admin.repository.ts'
import { findSportIdsBySlugs } from '../repositories/sport.repository.ts'

export type AdminProductSummary = Omit<AdminProductSummaryRow, '_count' | 'colorways'> & {
  colorwayCount: number
  previews: { styleCode: string; name: string; url: string | null }[]
}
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
    findAdminProducts(q, pageWindow({ page, limit })),
  ])
  const data = rows.map(({ _count, colorways, ...row }) => ({
    ...row,
    colorwayCount: _count.colorways,
    previews: colorways.map(({ styleCode, name, images }) => ({
      styleCode,
      name,
      url: images[0]?.url ?? null,
    })),
  }))
  return toPage(data, { page, limit }, total)
}

export async function getAdminProduct(id: string, db?: Db): Promise<AdminProductDetail> {
  const row = await findAdminProductById(id, db)
  if (row === null) throw notFound('sản phẩm')
  return { ...row, sports: row.sports.map(({ sport }) => sport) }
}

/** FR-ADM-01, 02: slug duy nhất; danh mục và môn phải có thật. */
export async function createProduct(
  input: CreateProductInput,
  actorId: string,
): Promise<AdminProductDetail> {
  const { category, sports, description, slug, ...product } = input
  // Chưa có phối màu nào, hiện ra thì khách chỉ gặp 404 (FR-ADM-01)
  if (product.isActive) throw fieldError('isActive', 'Thêm phối màu rồi mới hiển thị được.')
  const categoryId = await resolveCategory(category)
  const sportIds = await resolveSports(sports)
  // Mỗi lần thử một transaction: slug trùng làm hỏng transaction, không thử lại trong đó được
  const insert = (candidate: string) =>
    runInTransaction(async (tx) => {
      const data = { ...product, slug: candidate, description: description ?? null }
      const id = await insertProduct({ ...data, categoryId, sportIds }, tx)
      const log = { actorId, targetId: id, targetLabel: input.name, after: input }
      await recordAudit({ ...log, action: 'product.create' }, tx)
      return id
    })
  const id = await slugChecked(() =>
    slug === undefined ? insertWithSlug(product.name, insert) : insert(slug),
  )
  return getAdminProduct(id)
}

/** Ẩn hoặc hiện bằng `isActive`; không có xoá (FR-ADM-01: đơn cũ vẫn trỏ tới sản phẩm). */
export async function updateProduct(
  id: string,
  input: UpdateProductInput,
  actorId: string,
): Promise<AdminProductDetail> {
  const { version, ...patch } = input
  const { category, sports, ...changes } = patch
  const categoryId = category === undefined ? undefined : await resolveCategory(category)
  const sportIds = sports === undefined ? undefined : await resolveSports(sports)
  const ids = {
    ...(categoryId !== undefined && { categoryId }),
    ...(sportIds !== undefined && { sportIds }),
  }
  return slugChecked(() =>
    runInTransaction(async (tx) => {
      if (!(await lockProductById(id, tx))) throw notFound('sản phẩm')
      const current = await getAdminProduct(id, tx)
      assertVersion(current.version, version)
      if (input.isActive && !current.isActive) assertSellable(current)
      await updateProductById(id, { ...changes, ...ids }, tx)
      const after = { ...patch, ...(sports && { sports: sports.toSorted() }) }
      const before = pickChanged(
        {
          ...current,
          category: current.category.slug,
          sports: current.sports.map(({ slug }) => slug).toSorted(),
        },
        // Môn không có thứ tự: đảo chỗ không phải là sửa
        after,
      )
      const log = { actorId, targetId: id, targetLabel: current.name, before, after }
      await recordAudit({ ...log, action: 'product.update' }, tx)
      return getAdminProduct(id, tx)
    }),
  )
}

function assertSellable({ colorways }: AdminProductDetail): void {
  if (
    colorways.some(
      (color) => color.isActive && color.images.length && color.skus.some((sku) => sku.isActive),
    )
  )
    return
  throw fieldError('isActive', 'Cần một phối màu đang bật có ảnh và size trước khi hiển thị.')
}

// Slug danh mục, môn sai là lỗi của người nhập: 400 chỉ đúng ô, như lỗi Zod
async function resolveCategory(slug: string): Promise<string> {
  const id = await findCategoryIdBySlug(slug)
  if (id === null) throw fieldError('category', 'Danh mục không tồn tại')
  return id
}

async function resolveSports(slugs: string[]): Promise<string[]> {
  const unique = [...new Set(slugs)]
  const ids = await findSportIdsBySlugs(unique)
  if (ids.length !== unique.length) throw fieldError('sports', 'Có môn thể thao không tồn tại')
  return ids
}

const slugChecked = <T>(write: () => Promise<T>) =>
  uniqueConflict(write, { slug: { code: 'SLUG_TAKEN', detail: 'Slug đã được dùng' } })

// Thử trực tiếp trên ràng buộc unique để hai lần tạo đồng thời không chọn cùng URL.
async function insertWithSlug(name: string, insert: (candidate: string) => Promise<string>) {
  const base = slugify(name) || 'san-pham'
  try {
    return await insert(base)
  } catch (error) {
    if (!(error instanceof UniqueViolationError)) throw error
    return insert(base + '-' + crypto.randomUUID().slice(0, 8))
  }
}
