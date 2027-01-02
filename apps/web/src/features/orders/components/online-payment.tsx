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
export function OnlinePayment(props: PaymentProps) {
  // Giữ ở đây, không ở nút: bị từ chối thì đơn đổi và nút biến mất, câu lý do phải ở lại
  const retry = useRetryPayment(props.order.code)
  return (
    <>
      <PaymentState {...props} retry={retry} />
      <NoticeText
        notice={
          retry.isError ? { tone: 'error', text: retryPaymentErrorMessage(retry.error) } : null
        }
      />
    </>
  )
}

interface PaymentProps {
  now: number
  order: OrderDetail
  returning: ReturnState
}

type Retry = ReturnType<typeof useRetryPayment>

function PaymentState({ order, returning, now, retry }: PaymentProps & { retry: Retry }) {
  if (order.paymentMethod !== 'ONLINE') return null
  if (order.refundStatus)
    return (
      <p role="status" className="border-l-2 border-ink pl-4 text-sm">
        {order.refundStatus === 'PENDING'
          ? 'Có khoản thanh toán đang chờ hoàn tiền.'
          : 'Stride đã ghi nhận hoàn tiền. Thời gian nhận tiền tùy thuộc vào ngân hàng của bạn.'}
      </p>
    )
  if (order.status === 'CANCELLED') return <CancelledNote order={order} returning={returning} />
  if (order.paymentStatus === 'PAID') {
    const thanks = returning === 'none' ? null : 'Stride đã nhận thanh toán của bạn. Cảm ơn bạn!'
    return <NoticeText notice={thanks === null ? null : { tone: 'success', text: thanks }} />
  }
  if (order.paymentUnderReview)
    return (
      <p role="status" className="border-l-2 border-ink pl-4 text-sm">
        VNPay đang kiểm tra lần trả này. Đơn được giữ lại, bạn không cần thanh toán thêm.
      </p>
    )
  // Chỉ đơn còn chờ mới đợi kết quả: đơn đã huỷ thì không còn gì để chờ
  const pending = order.status === 'PENDING'
  // VNPay đã báo lần trả này không thành thì không còn gì để chờ
  const failed = order.lastPaymentFailed === true && returning !== 'none'
  if (returning === 'waiting' && pending && !failed) {
    return (
      <p role="status" className="text-sm">
        Đang chờ VNPay xác nhận thanh toán…
      </p>
    )
  }
  const dueAt = order.paymentDueAt
  const timedOut = returning === 'timedOut' && pending
  if (!pending || !dueAt || !(Date.parse(dueAt) > now)) return null
  return (
    <div className="space-y-3 rounded-xl border border-neutral-200 p-6">
      {failed && <p className="text-sm">VNPay báo thanh toán chưa thành công.</p>}
      {timedOut && !failed && (
        <p className="text-sm">
          Chưa nhận được kết quả từ VNPay. Nếu bạn đã trả tiền, đơn sẽ tự cập nhật trong vài phút;
          nếu chưa, hãy thanh toán lại.
        </p>
      )}
      <PayAgain dueAt={dueAt} retry={retry} />
    </div>
  )
}

/**
 * Đơn huỷ mà chưa có khoản thu nào: có thể khách vẫn vừa trả tiền, vì đơn quá hạn lúc khách còn ở
 * trang VNPay, hay VNPay đang nghi ngờ khoản đó.
 */
function CancelledNote({ order, returning }: Pick<PaymentProps, 'order' | 'returning'>) {
  const text = order.paymentUnderReview
    ? 'Đơn đã huỷ. VNPay đang kiểm tra lần trả này; nếu tiền đã bị trừ, Stride sẽ hoàn lại.'
    : returning !== 'none'
      ? 'Đơn đã bị huỷ trước khi có kết quả từ VNPay. Nếu bạn đã trả, Stride sẽ hoàn tiền.'
      : null
  if (text === null) return null
  return (
    <p role="status" className="border-l-2 border-ink pl-4 text-sm">
      {text}
    </p>
  )
}

function PayAgain({ dueAt, retry }: { dueAt: string; retry: Retry }) {
  const { reset } = retry
  // Back từ VNPay có thể hiện lại trang từ bộ nhớ, với nút còn kẹt ở "Đang chuyển…"
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) reset()
    }
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [reset])
  const pay = () => {
    if (Date.parse(dueAt) <= Date.now()) return
    retry.mutate(undefined, {
      onSuccess: (order) => {
        if (order.paymentUrl !== null) browser.assign(order.paymentUrl)
      },
    })
  }
  const leaving = retry.isPending || (retry.isSuccess && retry.data.paymentUrl !== null)
  return (
    <>
      <Button onClick={pay} disabled={leaving}>
        {leaving ? 'Đang chuyển sang VNPay…' : 'Thanh toán lại'}
      </Button>
      <NoticeText
        notice={
          retry.isSuccess && !leaving
            ? {
                tone: 'error',
                text: 'Không nhận được liên kết VNPay. Vui lòng kiểm tra lại đơn hàng.',
              }
            : null
        }
      />
    </>
  )
}
