import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { isNotFound } from '../../shared/api-client.ts'
import { NotFoundPage } from '../../shared/not-found-page.tsx'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { LoadingMessage } from '../../shared/ui/loading-message.tsx'
import { useNow } from '../../shared/use-now.ts'
import { CancelOrder } from './cancel-order.tsx'
import { OnlinePayment } from './online-payment.tsx'
import { OrderDetailView } from './order-detail-view.tsx'
import { awaitsOnlinePayment, paymentStateLabel, type ReturnState } from './payment-labels.ts'
import { useOrder } from './use-orders.ts'

// IPN thường tới trong vài giây; quá 60 giây thì thôi hỏi và để khách tự chọn (WEB-22)
export const POLL_INTERVAL_MS = 2_000
export const POLL_TIMEOUT_MS = 60_000

/** Chi tiết một đơn (WEB-11): `/tai-khoan/don-hang/{code}`, cũng là trang VNPay chuyển về. */
export function OrderDetailPage() {
  const { code = '' } = useParams()
  const returning = useReturnFromVnpay()
  const order = useOrder(code, (data) =>
    returning === 'waiting' && data !== undefined && awaitsOnlinePayment(data)
      ? POLL_INTERVAL_MS
      : false,
  )
  const now = useNow(30_000)

  if (order.isPending) return <LoadingMessage what="đơn hàng" />
  if (order.isError) {
    // Đơn của người khác cũng là 404 (FR-ORD-09)
    if (isNotFound(order.error)) return <NotFoundPage />
    return <ErrorMessage what="đơn hàng" error={order.error} />
  }
  return (
    <div className="mx-auto max-w-3xl">
      <OrderDetailView
        order={order.data}
        title={`Đơn ${order.data.code} | Stride`}
        back={{ to: '/tai-khoan/don-hang', label: 'Đơn của tôi' }}
        paymentNote={paymentStateLabel(order.data, now) ?? undefined}
        // BR-08: khách chỉ huỷ được đơn còn chờ xác nhận
        footer={order.data.status === 'PENDING' && <CancelOrder code={order.data.code} />}
      >
        <OnlinePayment order={order.data} returning={returning} />
      </OrderDetailView>
    </div>
  )
}

/** VNPay gắn `vnp_*` vào URL quay về; chỉ dùng để biết khách vừa từ đó về, không đọc kết quả. */
function useReturnFromVnpay(): ReturnState {
  const [params] = useSearchParams()
  const returned = params.has('vnp_TxnRef')
  const [timedOut, setTimedOut] = useState(false)
  useEffect(() => {
    if (!returned) return
    const timer = setTimeout(() => setTimedOut(true), POLL_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [returned])
  if (!returned) return 'none'
  return timedOut ? 'timedOut' : 'waiting'
}
