import { fieldError, notFound } from '../../../shared/infra/app-error.ts'
import { pageWindow, toPage, type Page } from '../../../shared/models/page.ts'
import { UniqueViolationError } from '../../../shared/repositories/transaction.repository.ts'
import type { CreatePromoCodeInput, UpdatePromoCodeInput } from '../http/promo-code-admin.schema.ts'
import {
  countPromoCodes,
  findPromoCodes,
  insertPromoCode,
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

export async function createPromoCode(input: CreatePromoCodeInput): Promise<AdminPromoCode> {
  try {
    return await insertPromoCode(input)
  } catch (error) {
    if (!(error instanceof UniqueViolationError)) throw error
    throw fieldError('code', 'Mã giảm giá đã có', 'PROMO_CODE_TAKEN')
  }
}

/** Đổi % không đụng đơn đã đặt: đơn giữ bản chụp số tiền giảm. */
export async function updatePromoCode(
  id: string,
  input: UpdatePromoCodeInput,
): Promise<AdminPromoCode> {
  const promo = await updatePromoCodeById(id, input)
  if (promo === null) throw notFound('mã giảm giá')
  return promo
}
