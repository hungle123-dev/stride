import { Link } from 'react-router'
import { DataTable } from '@/components/ui/data-table.tsx'
import type { AdminOrderSummary } from '@/features/admin/api/admin-orders-api.ts'
import {
  adminPaymentLabel,
  needsRefund,
  PAYMENT_METHOD_SHORT,
} from '@/features/admin/utils/admin-payment.ts'
import { OrderStatusBadge } from '@/features/orders/index.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

/** Đơn của mọi khách (WEB-16); đơn cần hoàn tiền có nền cam nhạt. */
export function OrdersTable({ orders }: { orders: AdminOrderSummary[] }) {
  return (
    <DataTable
      columns={[
        { label: 'Mã đơn' },
        { label: 'Khách' },
        { label: 'Đặt lúc', wideOnly: true },
        { label: 'Số món', wideOnly: true },
        { label: 'Tổng' },
        { label: 'Thanh toán' },
        { label: 'Trạng thái' },
      ]}
    >
      {orders.map((order) => (
        <tr key={order.code} className={needsRefund(order) ? 'bg-accent/5' : ''}>
          <td>
            <Link
              to={`/admin/don-hang/${order.code}`}
              className="font-medium hover:text-neutral-500"
            >
              {order.code}
            </Link>
          </td>
          <td>
            {order.customer.fullName}
            <span className="block text-xs text-neutral-500">{order.customer.email}</span>
          </td>
          <td className="hidden sm:table-cell">{formatDateTime(order.createdAt)}</td>
          <td className="hidden sm:table-cell">{order.itemCount}</td>
          <td className="font-medium">{formatVnd(order.total)}</td>
          <td className={needsRefund(order) ? 'text-accent' : ''}>
            {PAYMENT_METHOD_SHORT[order.paymentMethod]} · <span>{adminPaymentLabel(order)}</span>
          </td>
          <td>
            <OrderStatusBadge status={order.status} />
          </td>
        </tr>
      ))}
    </DataTable>
  )
}
