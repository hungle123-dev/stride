import { AppError, fieldError, notFound } from '../../../shared/infra/app-error.ts'
import { runInTransaction, type Db } from '../../../shared/repositories/transaction.repository.ts'
import { recordAudit } from '../../audit/index.ts'
import type { CreateDropInput, UpdateDropInput } from '../http/drop-admin.schema.ts'
import { lockColorwayById } from '../repositories/colorway-admin.repository.ts'
import {
  countOverlappingDrops,
  deleteDropById,
  findDropById,
  findDrops,
  insertDrop,
  updateDropById,
  type AdminDropRow,
} from '../repositories/drop.repository.ts'

export interface AdminDrop {
  id: string
  opensAt: Date
  endsAt: Date
  colorway: { id: string; name: string; styleCode: string; productName: string }
  /** Số đôi còn trong kho của các size đang bán */
  stock: number
  orderCount: number
}

function toAdminDrop({ colorway, _count, ...drop }: AdminDropRow): AdminDrop {
  const { id, name, styleCode, product, skus } = colorway
  return {
    ...drop,
    colorway: { id, name, styleCode, productName: product.name },
    stock: skus.reduce((sum, sku) => sum + sku.stock, 0),
    orderCount: _count.orders,
  }
}

export const listDrops = async (): Promise<AdminDrop[]> => (await findDrops()).map(toAdminDrop)

/** FR-DROP-01: giờ mở phải ở tương lai, hai đợt của một phối màu không chồng giờ. */
export async function createDrop(
  input: CreateDropInput,
  actorId: string,
  now: Date,
): Promise<AdminDrop> {
  if (input.opensAt <= now) throw fieldError('opensAt', 'Giờ mở bán phải ở tương lai')
  return runInTransaction(async (tx) => {
    const colorway = await lockColorwayById(input.colorwayId, tx)
    if (colorway === null) throw fieldError('colorwayId', 'Không có phối màu này')
    await assertFreeWindow(input, tx)
    const id = await insertDrop(input, tx)
    const log = { actorId, targetId: id, targetLabel: colorway.styleCode, after: input }
    await recordAudit({ ...log, action: 'drop.create' }, tx)
    return toAdminDrop(await dropOrNotFound(id, tx))
  })
}

/** Đã mở thì chỉ đổi được giờ đóng: khách đang mua theo giờ mở đã công bố. */
export async function updateDrop(
  id: string,
  input: UpdateDropInput,
  { actorId, now }: { actorId: string; now: Date },
): Promise<AdminDrop> {
  return runInTransaction(async (tx) => {
    const drop = await lockDrop(id, tx)
    const opensAt = input.opensAt ?? drop.opensAt
    const endsAt = input.endsAt ?? drop.endsAt
    if (opensAt.getTime() !== drop.opensAt.getTime()) {
      if (drop.opensAt <= now) throw fieldError('opensAt', 'Đợt đã mở nên không đổi được giờ mở')
      if (opensAt <= now) throw fieldError('opensAt', 'Giờ mở bán phải ở tương lai')
    }
    if (endsAt <= opensAt) throw fieldError('endsAt', 'Giờ đóng phải sau giờ mở')
    await assertFreeWindow({ colorwayId: drop.colorway.id, opensAt, endsAt, exceptId: id }, tx)
    await updateDropById(id, input, tx)
    const log = { actorId, targetId: id, targetLabel: drop.colorway.styleCode }
    const before = { opensAt: drop.opensAt, endsAt: drop.endsAt }
    await recordAudit({ ...log, action: 'drop.update', before, after: { opensAt, endsAt } }, tx)
    return toAdminDrop(await dropOrNotFound(id, tx))
  })
}

/** Xoá đợt tạo nhầm; đợt đã mở có thể đã có đơn nên chỉ đóng sớm được. Không có thì thôi. */
export async function deleteDrop(id: string, actorId: string, now: Date): Promise<void> {
  await runInTransaction(async (tx) => {
    const found = await findDropById(id, tx)
    if (found === null) return
    const drop = await lockDrop(id, tx)
    if (drop.opensAt <= now) {
      throw new AppError('DROP_STARTED', { detail: 'Đợt đã mở. Muốn dừng thì sửa giờ đóng.' })
    }
    await deleteDropById(id, tx)
    const before = { opensAt: drop.opensAt, endsAt: drop.endsAt }
    const log = { actorId, targetId: id, targetLabel: drop.colorway.styleCode, before }
    await recordAudit({ ...log, action: 'drop.delete' }, tx)
  })
}

/** Khoá phối màu rồi đọc lại đợt, cùng thứ tự với lúc tạo. */
async function lockDrop(id: string, tx: Db): Promise<AdminDropRow> {
  const drop = await dropOrNotFound(id, tx)
  await lockColorwayById(drop.colorway.id, tx)
  return dropOrNotFound(id, tx)
}

async function dropOrNotFound(id: string, tx: Db): Promise<AdminDropRow> {
  const drop = await findDropById(id, tx)
  if (drop === null) throw notFound('đợt mở bán')
  return drop
}

async function assertFreeWindow(
  window: { colorwayId: string; opensAt: Date; endsAt: Date; exceptId?: string },
  tx: Db,
): Promise<void> {
  if ((await countOverlappingDrops(window, tx)) > 0) {
    throw fieldError('opensAt', 'Phối màu này đã có đợt khác trong khoảng giờ đó')
  }
}
