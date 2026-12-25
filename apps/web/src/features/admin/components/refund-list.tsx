import { useState } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { ConfirmDialog } from '@/components/overlays/confirm-dialog.tsx'
import type { AdminOrderDetail, AdminPayment } from '@/features/admin/api/admin-orders-api.ts'
import { useRecordRefund } from '@/features/admin/api/use-admin-orders.ts'
import { useCan } from '@/features/auth/index.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { messageFor } from '@/utils/message-for.ts'

/** Các khoản đã thu qua VNPay và nút ghi nhận đã hoàn tay (BR-27). */
export function RefundList({ order }: { order: AdminOrderDetail }) {
  const record = useRecordRefund(order.code)
  const canRecord = useCan('refund:record')
  const [selected, setSelected] = useState<AdminPayment | null>(null)
  if (order.payments.length === 0) return null
  const failed = record.isError
    ? messageFor(
        record.error,
        { REFUND_NOT_ALLOWED: 'Khoản này đã được ghi nhận hoàn hoặc không còn cần hoàn.' },
        'Không ghi nhận được. Hãy thử lại.',
      )
    : undefined
  return (
    <div className="mt-3 space-y-3">
      <ul className="space-y-3">
        {order.payments.map((payment) => (
          <li key={payment.id} className="space-y-2 border-t border-neutral-200 pt-3">
            <p className="font-medium">{formatVnd(payment.amount)}</p>
            <p className="text-neutral-500">
              Mã giao dịch VNPay: {payment.gatewayTransactionNo ?? 'không có'}
            </p>
            {payment.refundedAt !== null && <p>Đã hoàn lúc {formatDateTime(payment.refundedAt)}</p>}
            {payment.needsRefund && canRecord && (
              <Button
                size="sm"
                disabled={record.isPending}
                onClick={() => {
                  record.reset()
                  setSelected(payment)
                }}
              >
                Ghi nhận đã hoàn
              </Button>
            )}
          </li>
        ))}
      </ul>
      {selected && (
        <ConfirmDialog
          title="Ghi nhận đã hoàn tiền?"
          description={`Chỉ xác nhận khi bạn đã hoàn ${formatVnd(selected.amount)} cho đơn ${order.code} qua VNPay (giao dịch ${selected.gatewayTransactionNo ?? selected.id}). Thao tác này không chuyển tiền cho khách.`}
          action="Xác nhận đã hoàn"
          onClose={() => setSelected(null)}
          onConfirm={() => record.mutate(selected.id)}
        />
      )}
      <FormAlert message={failed} />
    </div>
  )
}
