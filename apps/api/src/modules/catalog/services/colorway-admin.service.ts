import { fieldError, notFound } from '../../../shared/infra/app-error.ts'
import { priceError } from '../../../shared/models/pricing.ts'
import {
  runInTransaction,
  UniqueViolationError,
  type Db,
} from '../../../shared/repositories/transaction.repository.ts'
import type {
  CreateColorwayInput,
  CreateSkuInput,
  UpdateColorwayInput,
} from '../http/product-admin.schema.ts'
import { sizeOrder } from '../models/size.ts'
import {
  findColorwayForUpdate,
  findNextColorwayPosition,
  insertColorway,
  insertSku,
  lockColorway,
  lockProduct,
  updateColorwayById,
  type ColorwayForUpdate,
} from '../repositories/colorway-admin.repository.ts'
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
  assertPrices(input)
  await duplicateChecked(() =>
    runInTransaction(async (tx) => {
      if (!(await lockProduct(productId, tx))) throw notFound('sản phẩm')
      const position = await findNextColorwayPosition(productId, tx)
      const colorway = { ...input, releasedAt: input.releasedAt ?? now }
      await insertColorway(productId, position, colorway, tx)
    }),
  )
  return getAdminProduct(productId)
}

/** Đổi giá không động tới đơn cũ: đơn đã chụp giá lúc đặt (BR-11). */
export async function updateColorway(
  id: string,
  input: UpdateColorwayInput,
): Promise<AdminProductDetail> {
  const productId = await duplicateChecked(() =>
    runInTransaction(async (tx) => {
      // Khoá trước khi đọc: giá còn lại dùng để so phải là giá lúc ghi
      await lockColorway(id, tx)
      const current = await colorwayOrNotFound(id, tx)
      assertPrices({
        price: input.price ?? current.price,
        salePrice: input.salePrice === undefined ? current.salePrice : input.salePrice,
      })
      await updateColorwayById(id, input, tx)
      return current.productId
    }),
  )
  return getAdminProduct(productId)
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

async function colorwayOrNotFound(id: string, db?: Db): Promise<ColorwayForUpdate> {
  const colorway = await findColorwayForUpdate(id, db)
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
