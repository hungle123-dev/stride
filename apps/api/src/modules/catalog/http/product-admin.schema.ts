import { z } from 'zod'
import {
  idParams,
  MAX_SLUG_LENGTH,
  version,
  versionedPatch,
} from '../../../shared/http/params.schema.ts'
import { adminSearch, pagingShape } from '../../../shared/http/query.schema.ts'
import { COLOR_FAMILIES, GENDERS } from '../models/catalog.ts'
import { SIZE_PATTERN } from '../models/size.ts'

// Giống slug đã có trong seed: chữ thường không dấu, số, gạch ngang ở giữa
const slug = z
  .string()
  .trim()
  .min(1, 'Nhập slug')
  .max(MAX_SLUG_LENGTH, 'Slug quá dài')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang')

const fields = {
  name: z.string().trim().min(1, 'Nhập tên sản phẩm').max(200),
  slug,
  description: z.string().trim().max(5000).nullable(),
  gender: z.enum(GENDERS),
  /** Slug của danh mục, như ở API công khai */
  category: z.string().trim().min(1, 'Chọn danh mục').pipe(slug),
  /** Slug các môn; gửi lên là thay cả danh sách */
  sports: z.array(slug).max(10),
  isActive: z.boolean(),
}

export const createProductSchema = z.strictObject({
  ...fields,
  slug: slug.optional(),
  description: fields.description.optional(),
  sports: fields.sports.default([]),
  isActive: fields.isActive.default(false),
})

export const updateProductSchema = versionedPatch(
  z.strictObject({ ...z.object(fields).partial().shape, version }),
)

export const productIdParamsSchema = idParams('Mã sản phẩm không hợp lệ')

export const adminProductListQuerySchema = z.strictObject({
  q: adminSearch,
  ...pagingShape,
})

export type CreateProductInput = z.output<typeof createProductSchema>
export type UpdateProductInput = z.output<typeof updateProductSchema>
export type AdminProductListQuery = z.output<typeof adminProductListQuerySchema>

const styleCode = z
  .string()
  .trim()
  .toUpperCase()
  .min(1, 'Nhập mã style')
  .max(40)
  .regex(/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/, 'Mã style chỉ gồm chữ, số và dấu gạch ngang')

// Giá là số nguyên VND (ADR-0004); BR-02 giữa giá gốc và giá sale do service kiểm tra
const vnd = z
  .number('Nhập giá')
  .int('Giá phải là số nguyên VND')
  .positive('Giá phải lớn hơn 0')
  .max(1e9, 'Giá tối đa 1 tỷ')

/** Ảnh trên CDN ngoài, hay ảnh shop tự phục vụ: một file ngay trong /catalog/. */
const imageUrl = z.union(
  [z.url({ protocol: /^https$/ }), z.string().regex(/^\/catalog\/[\w-]+(\.[\w-]+)+$/)],
  'URL ảnh phải bắt đầu bằng https:// hoặc /catalog/',
)

const image = z.strictObject({
  url: imageUrl.pipe(z.string().max(500)),
  alt: z.string().trim().min(1, 'Nhập mô tả ảnh (alt)').max(200),
})

const colorwayFields = {
  styleCode,
  name: z.string().trim().min(1, 'Nhập tên phối màu').max(100),
  colors: z.array(z.enum(COLOR_FAMILIES)).min(1, 'Chọn ít nhất một màu').max(3),
  price: vnd,
  salePrice: vnd.nullable(),
  releasedAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  isActive: z.boolean(),
  /** Thứ tự ảnh là thứ tự trong mảng; gửi lên là thay cả danh sách */
  images: z.array(image).max(10),
}

export const createColorwaySchema = z.strictObject({
  ...colorwayFields,
  salePrice: colorwayFields.salePrice.default(null),
  releasedAt: colorwayFields.releasedAt.optional(),
  isActive: colorwayFields.isActive.default(true),
  images: colorwayFields.images.default([]),
})

export const updateColorwaySchema = versionedPatch(
  z.strictObject({ ...z.object(colorwayFields).partial().shape, version }),
)

export const colorwayIdParamsSchema = idParams('Mã phối màu không hợp lệ')

export const createSkuSchema = z.strictObject({
  size: z
    .string()
    .trim()
    .toUpperCase()
    .regex(SIZE_PATTERN, 'Size phải là số giày, XS → XXL hoặc ONE_SIZE'),
  stock: z.number().int().min(0).max(100_000).default(0),
})

export const updateSkuSchema = z.strictObject({ isActive: z.boolean() })

export type UpdateSkuInput = z.output<typeof updateSkuSchema>
export type CreateColorwayInput = z.output<typeof createColorwaySchema>
export type UpdateColorwayInput = z.output<typeof updateColorwaySchema>
export type CreateSkuInput = z.output<typeof createSkuSchema>
