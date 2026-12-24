import { Link } from 'react-router'
import { DataTable } from '@/components/display/data-table.tsx'
import { Checkbox } from '@/components/forms/checkbox.tsx'
import type { AdminOrderSummary } from '@/features/admin/api/admin-orders-api.ts'
import { adminPaymentLabel, PAYMENT_METHOD_SHORT } from '@/features/admin/utils/admin-payment.ts'
import { OrderStatusBadge } from '@/features/orders/index.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

interface OrdersTableProps {
  orders: AdminOrderSummary[]
  selected: ReadonlySet<string>
  onSelect: (code: string, checked: boolean) => void
}

/** Đơn của mọi khách (WEB-16); đơn cần hoàn tiền có nền cam nhạt, đơn chờ xác nhận chọn được. */
export function OrdersTable({ orders, selected, onSelect }: OrdersTableProps) {
  return (
    <DataTable
      columns={[
        { label: 'Chọn', srOnly: true },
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
        <tr key={order.code} className={order.needsRefund ? 'bg-accent/5' : ''}>
          <td>
            {order.status === 'PENDING' && (
              <Checkbox
                look="small"
                checked={selected.has(order.code)}
                onChange={(event) => onSelect(order.code, event.target.checked)}
              >
                <span className="sr-only">Chọn đơn {order.code}</span>
              </Checkbox>
            )}
          </td>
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
          <td className={order.needsRefund ? 'text-accent' : ''}>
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
