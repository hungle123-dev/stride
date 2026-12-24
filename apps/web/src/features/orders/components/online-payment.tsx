import { Button } from '@/components/ui/button.tsx'
import { NoticeText } from '@/components/ui/notice-text.tsx'
import type { OrderDetail } from '@/features/orders/api/orders-api.ts'
import { useRetryPayment } from '@/features/orders/api/use-orders.ts'
import { retryPaymentErrorMessage } from '@/features/orders/utils/order-errors.ts'
import type { ReturnState } from '@/features/orders/utils/payment-labels.ts'
import { browser } from '@/lib/browser.ts'

/**
 * Phần thanh toán online của chi tiết đơn (WEB-22). Kết quả chỉ lấy từ đơn mà server trả về,
 * không từ các tham số `vnp_*` VNPay gắn vào URL quay về: ai cũng sửa được URL (BR-15).
 */
export function OnlinePayment({
  order,
  returning,
}: {
  order: OrderDetail
  returning: ReturnState
}) {
  if (order.paymentMethod !== 'ONLINE') return null
  if (order.paymentStatus === 'PAID') {
    const thanks = returning === 'none' ? null : 'Stride đã nhận thanh toán của bạn. Cảm ơn bạn!'
    return <NoticeText notice={thanks === null ? null : { tone: 'success', text: thanks }} />
  }
  if (returning === 'waiting') {
    return (
      <p role="status" className="text-sm">
        Đang chờ VNPay xác nhận thanh toán…
      </p>
    )
  }
  const canPay = order.status === 'PENDING' && order.paymentDueAt !== null
  return (
    <div className="space-y-3 rounded-xl border border-neutral-200 p-6">
      {returning === 'timedOut' && (
        <p className="text-sm">
          Chưa nhận được kết quả từ VNPay. Nếu bạn đã trả tiền, đơn sẽ tự cập nhật trong vài phút;
          nếu chưa, hãy thanh toán lại.
        </p>
      )}
      {canPay && <PayAgain code={order.code} />}
    </div>
  )
}

function PayAgain({ code }: { code: string }) {
  const retry = useRetryPayment(code)
  const pay = () =>
    retry.mutate(undefined, {
      onSuccess: (order) => {
        if (order.paymentUrl !== null) browser.assign(order.paymentUrl)
      },
    })
  return (
    <>
      <Button onClick={pay} disabled={retry.isPending || retry.isSuccess}>
        {retry.isPending || retry.isSuccess ? 'Đang chuyển sang VNPay…' : 'Thanh toán lại'}
      </Button>
      <NoticeText
        notice={
          retry.isError ? { tone: 'error', text: retryPaymentErrorMessage(retry.error) } : null
        }
      />
    </>
  )
}
