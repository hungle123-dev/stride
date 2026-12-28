import { useState, type ReactNode } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { NoticeText } from '@/components/feedback/notice-text.tsx'
import type { AdminOrderSummary } from '@/features/admin/api/admin-orders-api.ts'
import { useConfirmOrders } from '@/features/admin/api/use-admin-orders.ts'
import { canConfirmOrder } from '../utils/admin-payment.ts'
import { OrdersTable } from './orders-table.tsx'

/** Bảng đơn kèm xác nhận nhiều đơn một lần. */
export function OrderBulkList({
  orders,
  empty,
}: {
  orders: AdminOrderSummary[]
  /** Hiện thay bảng khi không còn đơn; câu kết quả xác nhận vẫn ở lại phía trên */
  empty: ReactNode
}) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const confirm = useConfirmOrders()
  // Đơn đã chọn mà không còn trên trang hay không còn chờ thì không tính
  const codes = orders.filter((o) => canConfirmOrder(o) && selected.has(o.code)).map((o) => o.code)
  const select = (code: string, checked: boolean) => {
    const next = new Set(selected)
    if (checked) next.add(code)
    else next.delete(code)
    setSelected(next)
  }
  const result = confirm.data
  return (
    <div className="space-y-3">
      {codes.length > 0 && (
        <Button
          disabled={confirm.isPending}
          onClick={() => confirm.mutate(codes, { onSuccess: () => setSelected(new Set()) })}
        >
          Xác nhận {codes.length} đơn
        </Button>
      )}
      <NoticeText
        notice={
          result === undefined
            ? null
            : result.failed.length === 0
              ? { tone: 'success', text: `Đã xác nhận ${result.confirmed} đơn.` }
              : {
                  tone: 'error',
                  text: `Đã xác nhận ${result.confirmed} đơn. Chưa xác nhận được: ${result.failed.join(', ')}.`,
                }
        }
      />
      {orders.length === 0 ? (
        empty
      ) : (
        <OrdersTable
          busy={confirm.isPending}
          orders={orders}
          selected={selected}
          onSelect={select}
        />
      )}
    </div>
  )
}
