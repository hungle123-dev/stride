import { priceError } from '../models/pricing.ts'
import { sizeOrder } from '../models/size.ts'
import {
  findColorwayForUpdate,
  findNextColorwayPosition,
  insertColorway,
  insertSku,
  productExists,
  updateColorwayById,
  type ColorwayForUpdate,
} from '../repositories/colorway-admin.repository.ts'
import { UniqueViolationError } from '../repositories/transaction.repository.ts'
import { fieldError, notFound } from '../utils/app-error.ts'
import type {
  CreateColorwayInput,
  CreateSkuInput,
  UpdateColorwayInput,
} from '../validators/product-admin.schema.ts'
import { getAdminProduct, type AdminProductDetail } from './product-admin.service.ts'

// Mọi thao tác trả chi tiết sản phẩm, để trang quản trị vẽ lại từ một nguồn sau mỗi lần lưu.

/** FR-ADM-01, 02: phối màu mới đứng cuối; ngày ra mắt mặc định là lúc tạo. */
export async function createColorway({
  productId,
  input,
  now,
}: {
  productId: string
  input: CreateColorwayInput
  now: Date
}): Promise<AdminProductDetail> {
  if (!(await productExists(productId))) {
    throw notFound('sản phẩm')
  }
  assertPrices(input)
  const position = await findNextColorwayPosition(productId)
  await duplicateChecked(() =>
    insertColorway(productId, position, { ...input, releasedAt: input.releasedAt ?? now }),
  )
  return getAdminProduct(productId)
}

/** Đổi giá không động tới đơn cũ: đơn đã chụp giá lúc đặt (BR-11). */
export async function updateColorway(
  id: string,
  input: UpdateColorwayInput,
): Promise<AdminProductDetail> {
  const current = await colorwayOrNotFound(id)
  // Chỉ gửi một trong hai giá thì so với giá còn lại đang lưu
  assertPrices({
    price: input.price ?? current.price,
    salePrice: input.salePrice === undefined ? current.salePrice : input.salePrice,
  })
  await duplicateChecked(() => updateColorwayById(id, input))
  return getAdminProduct(current.productId)
}

/** FR-ADM-02: size không trùng trong cùng phối màu; vị trí theo `sizeOrder`. */
export async function createSku(
  colorwayId: string,
  input: CreateSkuInput,
): Promise<AdminProductDetail> {
  const current = await colorwayOrNotFound(colorwayId)
  await duplicateChecked(() =>
    insertSku(colorwayId, { ...input, sizeOrder: sizeOrder(input.size) }),
  )
  return getAdminProduct(current.productId)
}

async function colorwayOrNotFound(id: string): Promise<ColorwayForUpdate> {
  const colorway = await findColorwayForUpdate(id)
  if (colorway === null) throw notFound('phối màu')
  return colorway
}

function assertPrices(prices: { price: number; salePrice: number | null }): void {
  const error = priceError(prices)
  if (error !== null) {
    throw fieldError(error.path, error.message)
  }
}

const DUPLICATE = {
  styleCode: { code: 'STYLE_CODE_TAKEN', detail: 'Mã style này đã có phối màu khác dùng' },
  size: { code: 'SIZE_TAKEN', detail: 'Phối màu này đã có size đó' },
} as const

async function duplicateChecked<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write()
  } catch (error) {
    if (!(error instanceof UniqueViolationError)) throw error
    const { code, detail } = DUPLICATE[error.field as keyof typeof DUPLICATE]
    throw fieldError(error.field, detail, code)
  }
}
