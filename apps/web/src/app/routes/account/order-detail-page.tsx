import { Suspense, useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { NotFoundPage } from '@/app/routes/not-found-page.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import {
  awaitsOnlinePayment,
  CancelOrder,
  OnlinePayment,
  OrderDetailView,
  OrderReturns,
  paymentStateLabel,
  useOrder,
  type OrderDetail,
  type ReturnState,
} from '@/features/orders/index.ts'
import { ReviewLink } from '@/features/reviews/index.ts'
import { useNow } from '@/hooks/use-now.ts'
import { isNotFound } from '@/lib/api-client.ts'

// IPN thường tới trong vài giây; quá 60 giây thì thôi hỏi và để khách tự chọn (WEB-22)
const POLL_INTERVAL_MS = 2_000
const POLL_TIMEOUT_MS = 60_000

/** Chi tiết một đơn (WEB-11): `/tai-khoan/don-hang/{code}`, cũng là trang VNPay chuyển về. */
export function OrderDetailPage() {
  const { code = '' } = useParams()
  const [params] = useSearchParams()
  const returning = useReturnFromVnpay()
  const order = useOrder(code, (data) =>
    returning === 'waiting' &&
    // Đơn vừa bị huỷ thì tiền vẫn có thể về trễ, lúc đó trang báo đang chờ hoàn
    (data?.status === 'PENDING' || data?.status === 'CANCELLED') &&
    !data.lastPaymentFailed &&
    awaitsOnlinePayment(data)
      ? POLL_INTERVAL_MS
      : false,
  )
  const now = useNow(order.data?.paymentDueAt ? 1000 : 30_000)

  if (order.isPending) return <LoadingMessage what="đơn hàng" />
  // Tải lại nền lỗi thì giữ trang đang có; riêng mất hẳn (404) thì đổi
  // Đơn của người khác cũng là 404 (FR-ORD-09)
  if (isNotFound(order.error)) return <NotFoundPage />
  if (order.isLoadingError) return <ErrorMessage what="đơn hàng" error={order.error} />
  return (
    <OrderDetailView
      order={order.data}
      title={`Đơn ${order.data.code} | Stride`}
      back={{ to: '/tai-khoan/don-hang', label: 'Tất cả đơn hàng' }}
      paymentNote={paymentStateLabel(order.data, now) ?? undefined}
      afterItems={order.data.status === 'DELIVERED' && <OrderReturns order={order.data} />}
      // BR-19: món đã nhận mới đánh giá được
      itemAction={order.data.status === 'DELIVERED' ? reviewAction : undefined}
      // BR-08: khách chỉ huỷ được đơn còn chờ xác nhận
      action={
        <CancelOrder
          code={order.data.code}
          asking={params.has('huy')}
          allowed={order.data.status === 'PENDING'}
        />
      }
    >
      <OnlinePayment now={now} order={order.data} returning={returning} />
    </OrderDetailView>
  )
}

/** BR-19: món đã nhận mới đánh giá được. */
function reviewAction(item: OrderDetail['items'][number]) {
  return (
    <Suspense fallback={null}>
      <ReviewLink
        slug={item.productSlug}
        styleCode={item.styleCode}
        productName={item.productName}
      />
    </Suspense>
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
