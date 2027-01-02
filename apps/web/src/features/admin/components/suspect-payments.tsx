import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { ConfirmDialog } from '@/components/overlays/confirm-dialog.tsx'
import type { AdminOrderDetail, PaymentReview } from '@/features/admin/api/admin-orders-api.ts'
import { useReviewPayment } from '@/features/admin/api/use-admin-orders.ts'
import { useCan } from '@/features/auth/index.ts'
import { readText } from '@/utils/form-data.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { messageFor } from '@/utils/message-for.ts'

type Suspect = AdminOrderDetail['suspectPayments'][number]

/** Các khoản VNPay nghi ngờ và chỗ ghi kết quả sau khi kiểm ở trang của VNPay (FR-PAY-09). */
export function SuspectPayments({ order }: { order: AdminOrderDetail }) {
  const review = useReviewPayment(order.code)
  const canReview = useCan('refund:record')
  const failed = review.isError
    ? messageFor(
        review.error,
        { INVALID_TRANSITION: 'Giao dịch này đã có kết quả. Đã tải lại đơn.' },
        'Không ghi được kết quả. Hãy thử lại.',
      )
    : undefined
  return (
    <>
      {order.suspectPayments.length > 0 && (
        <div className="mt-3 space-y-3">
          <p role="status" className="font-medium text-danger">
            VNPay đã trừ tiền nhưng đang nghi ngờ giao dịch. Kiểm tra trên cổng VNPay rồi ghi kết
            quả ở đây.
          </p>
          {order.suspectPayments.map((payment) => (
            <div key={payment.id} className="space-y-2 border-t border-neutral-200 pt-3">
              <p className="font-medium">{formatVnd(payment.amount)}</p>
              <p className="text-neutral-500">Tạo lúc {formatDateTime(payment.createdAt)}</p>
              {canReview && (
                <ReviewForm
                  payment={payment}
                  busy={review.isPending}
                  onReview={(result) => review.mutate({ paymentId: payment.id, review: result })}
                />
              )}
            </div>
          ))}
        </div>
      )}
      <FormAlert message={failed} />
    </>
  )
}

interface ReviewFormProps {
  payment: Suspect
  busy: boolean
  onReview: (review: PaymentReview) => void
}

function ReviewForm({ payment, busy, onReview }: ReviewFormProps) {
  const [error, setError] = useState<string>()
  const [asking, setAsking] = useState<PaymentReview | null>(null)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const transactionNo = readText(new FormData(event.currentTarget), 'transactionNo')
    // Cùng luật với API: VNPay chỉ cấp mã bằng chữ số
    if (!/^\d{1,15}$/.test(transactionNo)) return setError('Nhập mã giao dịch, chỉ gồm chữ số.')
    setError(undefined)
    setAsking({ charged: true, transactionNo })
  }
  return (
    <form noValidate onSubmit={submit} className="space-y-2">
      <TextField
        name="transactionNo"
        label="Mã giao dịch VNPay"
        inputMode="numeric"
        maxLength={15}
        error={error}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          VNPay đã thu
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={busy}
          onClick={() => setAsking({ charged: false })}
        >
          Không thu
        </Button>
      </div>
      {asking && (
        <ConfirmDialog
          title={asking.charged ? 'Ghi là VNPay đã thu?' : 'Ghi là không thu?'}
          description={
            asking.charged
              ? `Khoản ${formatVnd(payment.amount)} (giao dịch ${asking.transactionNo}) được tính là đã trả. Không sửa lại được.`
              : `Khoản ${formatVnd(payment.amount)} được tính là chưa trả, đơn quá hạn sẽ tự huỷ. Không sửa lại được.`
          }
          action="Ghi kết quả"
          onClose={() => setAsking(null)}
          onConfirm={() => onReview(asking)}
        />
      )}
    </form>
  )
}
