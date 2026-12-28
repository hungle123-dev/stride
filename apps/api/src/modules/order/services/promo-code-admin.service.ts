import { fieldError, notFound } from '../../../shared/infra/app-error.ts'
import { pageWindow, toPage, type Page } from '../../../shared/models/page.ts'
import { runInTransaction } from '../../../shared/repositories/transaction.repository.ts'
import { uniqueConflict } from '../../../shared/services/unique-conflict.service.ts'
import { assertVersion } from '../../../shared/services/version-check.service.ts'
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

export function createPromoCode(
  input: CreatePromoCodeInput,
  actorId: string,
): Promise<AdminPromoCode> {
  const create = () =>
    runInTransaction(async (tx) => {
      const promo = await insertPromoCode(input, tx)
      const log = { actorId, targetId: promo.id, targetLabel: promo.code, after: input }
      await recordAudit({ ...log, action: 'promo.create' }, tx)
      return promo
    })
  return uniqueConflict(create, {
    code: { code: 'PROMO_CODE_TAKEN', detail: 'Mã giảm giá đã có' },
  })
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
    const { version, ...changes } = input
    assertVersion(current.version, version)
    if (input.maxUses !== undefined && input.maxUses < current.usedCount) {
      throw fieldError('maxUses', `Đã có ${current.usedCount} lượt dùng`)
    }
    const promo = await updatePromoCodeById(id, changes, tx)
    if (promo === null) throw notFound('mã giảm giá')
    const before = pickChanged(current, changes)
    const log = { actorId, targetId: id, targetLabel: promo.code, before, after: changes }
    await recordAudit({ ...log, action: 'promo.update' }, tx)
    return promo
  })
}
