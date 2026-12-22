import { z } from 'zod'
import { COLOR_FAMILIES, GENDERS, PRODUCT_SORTS } from '../models/catalog.ts'
import { normalizeSearchTerm, SEARCH_MAX_LENGTH, SEARCH_MIN_LENGTH } from '../models/search.ts'

/** Giá trần hợp lý cho bộ lọc; chặn số quá lớn trước khi tới PostgreSQL (INTEGER). */
const MAX_PRICE = 1_000_000_000
const slug = z.string().regex(/^[a-z0-9-]{1,100}$/, 'Slug không hợp lệ')
// Size giày "42.5", size áo "XL", "ONE_SIZE"
const size = z.string().regex(/^[A-Za-z0-9._-]{1,12}$/, 'Size không hợp lệ')

/** Tham số nhiều giá trị: lặp lại (`?color=A&color=B`) hoặc cách nhau bằng phẩy (`?color=A,B`). */
function list<T extends z.ZodType>(item: T) {
  return z.preprocess(
    (value) => {
      const values = Array.isArray(value) ? value : value === undefined ? [] : [value]
      return values
        .flatMap((v) => String(v).split(','))
        .map((v) => v.trim())
        .filter((v) => v !== '')
    },
    z.array(item).max(30, 'Quá nhiều giá trị'),
  )
}

/** Số nguyên viết bằng chữ số; không dùng z.coerce vì nó biến "" thành 0. */
function int(min: number, max: number) {
  return z
    .string()
    .regex(/^\d{1,10}$/, 'Phải là số nguyên')
    .transform(Number)
    .pipe(z.number().int().min(min).max(max))
}

/** Bộ lọc dùng chung cho danh sách và facets (FR-CAT-03, 04, 06). */
const filterShape = {
  gender: list(z.enum(GENDERS)),
  category: list(slug),
  sport: list(slug),
  color: list(z.enum(COLOR_FAMILIES)),
  size: list(size),
  minPrice: int(0, MAX_PRICE).optional(),
  maxPrice: int(0, MAX_PRICE).optional(),
  onSale: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  q: z
    .string()
    .transform(normalizeSearchTerm)
    .pipe(z.string().min(SEARCH_MIN_LENGTH).max(SEARCH_MAX_LENGTH))
    .optional(),
}

const priceRangeIsOrdered = {
  check: (q: { minPrice?: number | undefined; maxPrice?: number | undefined }) =>
    q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice,
  params: { path: ['minPrice'], message: 'minPrice phải nhỏ hơn hoặc bằng maxPrice' },
}

export const productListQuerySchema = z
  .strictObject({
    ...filterShape,
    sort: z.enum(PRODUCT_SORTS).default('featured'),
    page: int(1, 10_000).default(1),
    // FR-CAT-05: mặc định 24, tối đa 48
    limit: int(1, 48).default(24),
  })
  .refine(priceRangeIsOrdered.check, priceRangeIsOrdered.params)

export const productFacetsQuerySchema = z
  .strictObject(filterShape)
  .refine(priceRangeIsOrdered.check, priceRangeIsOrdered.params)

export const productSlugParamsSchema = z.strictObject({ slug })

export type ProductListQuery = z.output<typeof productListQuerySchema>
