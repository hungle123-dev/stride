import { Link } from 'react-router'
import { Card } from '@/components/display/card.tsx'
import { Icon } from '@/components/display/icon.tsx'
import type { Dashboard } from '@/features/admin/api/dashboard-api.ts'

/** "Việc cần làm" và "Bán chạy" ở cột phải trang tổng quan. */
export function WorkQueue({ queue }: { queue: Dashboard['queue'] }) {
  const rows = [
    { label: 'Xác nhận đơn', count: queue.pendingOrders, to: '/admin/don-hang?status=PENDING' },
    { label: 'Hoàn tiền', count: queue.needsRefund, to: '/admin/don-hang?needsRefund=true' },
    {
      label: 'Kiểm giao dịch VNPay nghi ngờ',
      count: queue.underReview,
      to: '/admin/don-hang?underReview=true',
    },
    { label: 'Trả hàng chờ xử lý', count: queue.openReturns, to: '/admin/doi-tra' },
    { label: 'Size hết hàng', count: queue.outOfStock, to: '/admin/ton-kho?stock=out' },
    {
      label: 'Size còn ≤ 3 chiếc',
      count: queue.lowStock,
      to: '/admin/ton-kho?stock=low',
    },
    { label: 'Đánh giá mới hôm nay', count: queue.newReviews, to: '/admin/danh-gia' },
  ]
  return (
    <Card>
      <h2 className="mb-2 text-lg font-semibold">Việc cần làm</h2>
      <ul className="divide-y divide-neutral-200">
        {rows.map(({ label, count, to }) => (
          <li key={label}>
            <Link
              to={to}
              className="flex items-center gap-3 py-3 text-sm font-medium hover:text-brand"
            >
              <span className="flex-1">{label}</span>
              <span className="text-base font-bold">{count}</span>
              <Icon name="arrow-right" className="size-4" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export function BestSellers({ items, days }: { items: Dashboard['bestSellers']; days: number }) {
  return (
    <Card>
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-semibold">Bán chạy</h2>
        <span className="text-xs text-neutral-500">{days} ngày</span>
      </div>
      {items.length === 0 && (
        <p className="mt-3 text-sm text-neutral-500">
          Chưa có sản phẩm được giao trong {days} ngày qua.
        </p>
      )}
      <ul className="divide-y divide-neutral-200">
        {items.map((item) => (
          <li key={item.productId} className="flex items-center gap-3 py-3 text-sm">
            {item.image && <img src={item.image.url} alt="" className="size-11 object-cover" />}
            <span className="min-w-0 flex-1">
              <Link to={`/admin/san-pham/${item.productId}`} className="block font-bold">
                {item.name}
              </Link>
              <span className="block text-xs text-neutral-500">{item.category}</span>
            </span>
            <span className="font-bold whitespace-nowrap">{item.quantity} món</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
