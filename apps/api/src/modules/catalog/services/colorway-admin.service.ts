import { fieldError, notFound } from '../../../shared/infra/app-error.ts'
import { priceError } from '../../../shared/models/pricing.ts'
import { runInTransaction, type Db } from '../../../shared/repositories/transaction.repository.ts'
import { uniqueConflict } from '../../../shared/services/unique-conflict.service.ts'
import { assertVersion } from '../../../shared/services/version-check.service.ts'
import { pickChanged, recordAudit } from '../../audit/index.ts'
import type {
  CreateColorwayInput,
  CreateSkuInput,
  UpdateColorwayInput,
  UpdateSkuInput,
} from '../http/product-admin.schema.ts'
import { sizeOrder } from '../models/size.ts'
import {
  findNextColorwayPosition,
  insertColorway,
  insertSku,
  lockColorwayById,
  lockProductById,
  updateColorwayById,
  type ColorwayForUpdate,
} from '../repositories/colorway-admin.repository.ts'
import {
  findProductIdBySkuId,
  findSkuLabelById,
  lockSkuStockById,
  updateSkuById,
} from '../repositories/sku.repository.ts'
import { getAdminProduct, type AdminProductDetail } from './product-admin.service.ts'

// Mọi thao tác trả chi tiết sản phẩm, để trang quản trị vẽ lại từ một nguồn sau mỗi lần lưu.

/** FR-ADM-01, 02: phối màu mới đứng cuối; ngày ra mắt mặc định là lúc tạo. */
export async function createColorway({
  productId,
  input,
  now,
  actorId,
}: {
  productId: string
  input: CreateColorwayInput
  now: Date
  actorId: string
}): Promise<AdminProductDetail> {
  assertPrices(input)
  return duplicateChecked(() =>
    runInTransaction(async (tx) => {
      if (!(await lockProductById(productId, tx))) throw notFound('sản phẩm')
      const position = await findNextColorwayPosition(productId, tx)
      const colorway = { ...input, releasedAt: input.releasedAt ?? now }
      const id = await insertColorway(productId, position, colorway, tx)
      const log = { actorId, targetId: id, targetLabel: input.styleCode, after: colorway }
      await recordAudit({ ...log, action: 'colorway.create' }, tx)
      return getAdminProduct(productId, tx)
    }),
  )
}

/** Đổi giá không động tới đơn cũ: đơn đã chụp giá lúc đặt (BR-11). */
export async function updateColorway(
  id: string,
  input: UpdateColorwayInput,
  actorId: string,
): Promise<AdminProductDetail> {
  return duplicateChecked(() =>
    runInTransaction(async (tx) => {
      // Khoá rồi mới đọc: giá còn lại dùng để so phải là giá lúc ghi
      const current = await colorwayOrNotFound(id, tx)
      const { version, ...patch } = input
      assertVersion(current.version, version)
      assertPrices({
        price: input.price ?? current.price,
        salePrice: input.salePrice === undefined ? current.salePrice : input.salePrice,
      })
      if (losesImagesOnSale(current, input)) {
        throw fieldError('images', 'Phối màu đang bán cần ít nhất một ảnh. Hãy ẩn nó trước.')
      }
      await updateColorwayById(id, patch, tx)
      const before = pickChanged(current, patch)
      const log = { actorId, targetId: id, targetLabel: current.styleCode, before, after: patch }
      await recordAudit({ ...log, action: 'colorway.update' }, tx)
      return getAdminProduct(current.productId, tx)
    }),
  )
}

/** FR-ADM-02: size không trùng trong cùng phối màu; vị trí theo `sizeOrder`. */
export async function createSku(
  colorwayId: string,
  input: CreateSkuInput,
  actorId: string,
): Promise<AdminProductDetail> {
  return duplicateChecked(() =>
    runInTransaction(async (tx) => {
      const current = await colorwayOrNotFound(colorwayId, tx)
      const sku = { ...input, sizeOrder: sizeOrder(input.size) }
      const id = await insertSku(colorwayId, sku, tx)
      const targetLabel = `${current.styleCode} size ${input.size}`
      const log = { actorId, targetId: id, targetLabel, after: input }
      await recordAudit({ ...log, action: 'sku.create' }, tx)
      return getAdminProduct(current.productId, tx)
    }),
  )
}

/** FR-ADM-01: ẩn hoặc hiện một size; đơn cũ giữ bản chụp nên không đổi. */
export async function updateSku(
  id: string,
  input: UpdateSkuInput,
  actorId: string,
): Promise<AdminProductDetail> {
  return runInTransaction(async (tx) => {
    const current = await lockSkuStockById(id, tx)
    if (current === null) throw notFound('SKU')
    await updateSkuById(id, input, tx)
    const targetLabel = await findSkuLabelById(id, tx)
    const before = pickChanged(current, input)
    const log = { actorId, targetId: id, targetLabel, before, after: input }
    await recordAudit({ ...log, action: 'sku.update' }, tx)
    return getAdminProduct(await findProductIdBySkuId(id, tx), tx)
  })
}

async function colorwayOrNotFound(id: string, tx: Db): Promise<ColorwayForUpdate> {
  const colorway = await lockColorwayById(id, tx)
  if (colorway === null) throw notFound('phối màu')
  return colorway
}

/**
 * Khách đang thấy phối màu này mà ảnh bị xoá hết, hoặc phối màu không ảnh được hiện lại. Phối màu
 * mới chưa có ảnh vẫn sửa được: nhân viên tạo trước, thêm ảnh sau.
 */
function losesImagesOnSale(current: ColorwayForUpdate, input: UpdateColorwayInput): boolean {
  const images = input.images ?? current.images
  const isActive = input.isActive ?? current.isActive
  const wasFine = current.images.length > 0 || !current.isActive
  return current.product.isActive && isActive && images.length === 0 && wasFine
}

function assertPrices(prices: { price: number; salePrice: number | null }): void {
  const error = priceError(prices)
  if (error !== null) {
    throw fieldError(error.path, error.message)
  }
}

const duplicateChecked = <T>(write: () => Promise<T>) =>
  uniqueConflict(write, {
    styleCode: { code: 'STYLE_CODE_TAKEN', detail: 'Mã style này đã có phối màu khác dùng' },
    size: { code: 'SIZE_TAKEN', detail: 'Phối màu này đã có size đó' },
  })
