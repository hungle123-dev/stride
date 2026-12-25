import { fieldError, notFound } from '../../../shared/infra/app-error.ts'
import { pageWindow, toPage, type Page } from '../../../shared/models/page.ts'
import {
  runInTransaction,
  UniqueViolationError,
} from '../../../shared/repositories/transaction.repository.ts'
import { pickChanged, recordAudit } from '../../audit/index.ts'
import type { CreatePromoCodeInput, UpdatePromoCodeInput } from '../http/promo-code-admin.schema.ts'
import {
  countPromoCodes,
  findPromoCodes,
  insertPromoCode,
  lockPromoCodeById,
  updatePromoCodeById,
  type AdminPromoCodeRow,
} from '../repositories/promo-code.repository.ts'

export type AdminPromoCode = AdminPromoCodeRow

/** FR-ADM-11: mọi mã, kể cả đã tắt hay hết hạn, mới tạo trước. */
export async function listPromoCodes(query: {
  page: number
  limit: number
}): Promise<Page<AdminPromoCode>> {
  const [total, rows] = await Promise.all([countPromoCodes(), findPromoCodes(pageWindow(query))])
  return toPage(rows, query, total)
}

export async function createPromoCode(
  input: CreatePromoCodeInput,
  actorId: string,
): Promise<AdminPromoCode> {
  try {
    return await runInTransaction(async (tx) => {
      const promo = await insertPromoCode(input, tx)
      const log = { actorId, targetId: promo.id, targetLabel: promo.code, after: input }
      await recordAudit({ ...log, action: 'promo.create' }, tx)
      return promo
    })
  } catch (error) {
    if (!(error instanceof UniqueViolationError)) throw error
    throw fieldError('code', 'Mã giảm giá đã có', 'PROMO_CODE_TAKEN')
  }
}

/** Đổi % không đụng đơn đã đặt: đơn giữ bản chụp số tiền giảm. */
export function updatePromoCode(
  id: string,
  input: UpdatePromoCodeInput,
  actorId: string,
): Promise<AdminPromoCode> {
  return runInTransaction(async (tx) => {
    const current = await lockPromoCodeById(id, tx)
    if (current === null) throw notFound('mã giảm giá')
    if (input.maxUses !== undefined && input.maxUses < current.usedCount) {
      throw fieldError('maxUses', `Đã có ${current.usedCount} lượt dùng`)
    }
    const promo = await updatePromoCodeById(id, input, tx)
    if (promo === null) throw notFound('mã giảm giá')
    const before = pickChanged(current, input)
    const log = { actorId, targetId: id, targetLabel: promo.code, before, after: input }
    await recordAudit({ ...log, action: 'promo.update' }, tx)
    return promo
  })
}
