import { Link } from 'react-router'
import { DataTable } from '@/components/display/data-table.tsx'
import { Checkbox } from '@/components/forms/checkbox.tsx'
import type { AdminOrderSummary } from '@/features/admin/api/admin-orders-api.ts'
import {
  adminPaymentLabel,
  canConfirmOrder,
  needsMoneyWork,
  PAYMENT_METHOD_SHORT,
} from '@/features/admin/utils/admin-payment.ts'
import { OrderStatusBadge } from '@/features/orders/index.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

const ORDER_COLUMNS = [
  { label: 'Chọn', srOnly: true },
  { label: 'Mã đơn' },
  { label: 'Khách' },
  { label: 'Đặt lúc', wideOnly: true },
  { label: 'Số món', wideOnly: true },
  { label: 'Tổng' },
  { label: 'Thanh toán' },
  { label: 'Trạng thái' },
]

interface OrdersTableProps {
  orders: AdminOrderSummary[]
  selected: ReadonlySet<string>
  busy: boolean
  onSelect: (code: string, checked: boolean) => void
}

/** Đơn của mọi khách (WEB-16); đơn cần xử lý tiền có nền cam nhạt, đơn chờ xác nhận chọn được. */
export function OrdersTable({ orders, selected, onSelect, busy }: OrdersTableProps) {
  return (
    <DataTable mobileRows columns={ORDER_COLUMNS}>
      {orders.map((order) => (
        <tr key={order.code} className={needsMoneyWork(order) ? 'bg-accent/5' : ''}>
          <td data-layout="actions">
            {canConfirmOrder(order) && (
              <Checkbox
                look="small"
                disabled={busy}
                checked={selected.has(order.code)}
                onChange={(event) => onSelect(order.code, event.target.checked)}
              >
                <span className="sr-only">Chọn đơn {order.code}</span>
              </Checkbox>
            )}
          </td>
          <td data-layout="primary" data-title="Mã đơn">
            <Link
              to={`/admin/don-hang/${order.code}`}
              className="font-medium whitespace-nowrap hover:text-neutral-500"
            >
              {order.code}
            </Link>
          </td>
          <td data-layout="full" data-title="Khách">
            {order.customer.fullName}
            <span className="block text-xs text-neutral-500">{order.customer.email}</span>
          </td>
          <td data-title="Đặt lúc" className="hidden sm:table-cell xl:whitespace-nowrap">
            {formatDateTime(order.createdAt)}
          </td>
          <td data-title="Số món" className="hidden sm:table-cell">
            {order.itemCount}
          </td>
          <td data-title="Tổng" className="font-medium">
            {formatVnd(order.total)}
          </td>
          <td
            data-layout="full"
            data-title="Thanh toán"
            className={needsMoneyWork(order) ? 'text-accent' : ''}
          >
            {PAYMENT_METHOD_SHORT[order.paymentMethod]} · <span>{adminPaymentLabel(order)}</span>
          </td>
          <td data-layout="full" data-title="Trạng thái">
            <OrderStatusBadge status={order.status} />
          </td>
        </tr>
      ))}
    </DataTable>
  )
}
