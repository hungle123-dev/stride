import { useEffect } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { NoticeText } from '@/components/feedback/notice-text.tsx'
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
  // Chỉ đơn còn chờ mới đợi kết quả: đơn đã huỷ thì không còn gì để chờ
  const pending = order.status === 'PENDING'
  if (returning === 'waiting' && pending) {
    return (
      <p role="status" className="text-sm">
        Đang chờ VNPay xác nhận thanh toán…
      </p>
    )
  }
  const canPay = pending && order.paymentDueAt !== null
  const timedOut = returning === 'timedOut' && pending
  if (!timedOut && !canPay) return null
  return (
    <div className="space-y-3 rounded-xl border border-neutral-200 p-6">
      {timedOut && (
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
  const { reset } = retry
  // Back từ VNPay có thể hiện lại trang từ bộ nhớ, với nút còn kẹt ở "Đang chuyển…"
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) reset()
    }
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [reset])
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
