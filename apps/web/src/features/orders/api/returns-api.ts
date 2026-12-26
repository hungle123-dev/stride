import { apiRequest } from '@/lib/api-client.ts'

export type ReturnStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'RECEIVED' | 'REFUNDED'

export interface ReturnLine {
  skuId: string
  quantity: number
}

export interface ReturnRequest {
  id: string
  status: ReturnStatus
  reason: string
  note: string | null
  refundAmount: number
  createdAt: string
  items: ReturnLine[]
}

/** 05-api mục 4.5, phần "Đổi trả". */
export interface OrderReturns {
  /** null khi không còn gửi được yêu cầu */
  returnableUntil: string | null
  returnable: ReturnLine[]
  requests: ReturnRequest[]
}

const path = (code: string) => `/orders/${encodeURIComponent(code)}/returns`

export function fetchReturns(code: string, signal?: AbortSignal): Promise<OrderReturns> {
  return apiRequest<OrderReturns>(path(code), { signal })
}

export interface BankAccount {
  bank: string
  number: string
  holder: string
}

export interface NewReturn {
  reason: string
  items: ReturnLine[]
  /** Bắt buộc với đơn COD (BR-28) */
  bankAccount?: BankAccount
}

export function requestReturn(code: string, body: NewReturn): Promise<OrderReturns> {
  return apiRequest<OrderReturns>(path(code), { method: 'POST', body })
}
