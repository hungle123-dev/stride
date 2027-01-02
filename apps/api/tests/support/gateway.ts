import { createHmac } from 'node:crypto'
import type { LookupAnswer, PaymentGateway } from '../../src/modules/payment/index.ts'

const HASH_SECRET = 'DEVONLYHASHSECRETDEVONLYHASHSEC0'
export const sign = (data: string) => createHmac('sha512', HASH_SECRET).update(data).digest('hex')

/** Cổng giả trả lời theo id giao dịch, không gọi mạng; mặc định là chưa trả. */
export function fakeGateway(
  answer: (paymentId: string) => LookupAnswer = () => ({ kind: 'unpaid' }),
): PaymentGateway & { asked: string[] } {
  const asked: string[] = []
  return {
    asked,
    checkoutUrl: () => 'https://pay.test',
    isAvailable: () => true,
    lookup: ({ paymentId }) => {
      asked.push(paymentId)
      return Promise.resolve(answer(paymentId))
    },
  }
}

/** Câu trả lời có kết quả cuối của cổng. */
export const gatewayResult = (
  amount: number,
  outcome: 'SUCCEEDED' | 'FAILED' | 'SUSPECT' = 'SUCCEEDED',
): LookupAnswer => ({ kind: 'result', result: { amount, outcome, transactionNo: '14700009' } })

/** Phản hồi `querydr` như VNPay ký: 15 trường theo thứ tự tài liệu, nối bằng `|`. */
export function vnpayReply(
  request: Record<string, string>,
  amount: number,
  status: string,
  extra = {},
) {
  const reply: Record<string, string> = {
    vnp_ResponseId: 'resp-1',
    vnp_Command: 'querydr',
    vnp_ResponseCode: '00',
    vnp_Message: 'QueryDR Success',
    vnp_TmnCode: 'DEVONLY0',
    vnp_TxnRef: request['vnp_TxnRef'] ?? '',
    vnp_Amount: String(amount * 100),
    vnp_BankCode: 'NCB',
    vnp_PayDate: '20261223145500',
    vnp_TransactionNo: '14700009',
    vnp_TransactionType: '01',
    vnp_TransactionStatus: status,
    vnp_OrderInfo: request['vnp_OrderInfo'] ?? '',
    vnp_PromotionCode: '',
    vnp_PromotionAmount: '',
    ...extra,
  }
  return { ...reply, vnp_SecureHash: sign(Object.values(reply).join('|')) }
}
