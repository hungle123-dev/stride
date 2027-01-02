import { Link } from 'react-router'
import { DataTable } from '@/components/display/data-table.tsx'
import type { Mismatch, Reconciliation } from '@/features/admin/api/reconciliation-api.ts'

const KIND_LABELS: Record<Mismatch['kind'], string> = {
  PAID_WITHOUT_CHARGE: 'Đơn ghi đã trả nhưng không có khoản thu',
  OVER_REFUNDED: 'Đã hoàn nhiều hơn số đã thu',
  STATUS: 'VNPay và Stride ghi kết quả khác nhau',
  AMOUNT: 'Số tiền ở VNPay khác số tiền của giao dịch',
  REFUND_NOT_RECORDED: 'VNPay đã hoàn nhưng Stride chưa ghi',
  UNREADABLE: 'VNPay trả lời không đọc được',
}

/** Kết quả đối soát từng ngày, mới nhất trước (FR-PAY-08); chỉ đọc. */
export function ReconciliationTable({ rows }: { rows: Reconciliation[] }) {
  return (
    <DataTable
      mobileRows
      columns={[{ label: 'Ngày' }, { label: 'Đã so với VNPay' }, { label: 'Kết quả' }]}
    >
      {rows.map(({ day, checked, gatewayChecked, mismatches }) => (
        <tr key={day}>
          <td data-title="Ngày" className="font-medium">
            {day.split('-').toReversed().join('/')}
          </td>
          <td data-title="Đã so với VNPay">
            {checked} giao dịch
            {!gatewayChecked && <span className="block text-xs text-accent">Chưa kiểm hết</span>}
          </td>
          <td data-layout="full" data-title="Kết quả">
            {mismatches.length === 0 && 'Không có lệch'}
            <ul>
              {mismatches.map(({ kind, orderCode, paymentId }) => (
                <li key={`${kind}-${orderCode}-${paymentId ?? ''}`} className="text-danger">
                  <Link to={`/admin/don-hang/${orderCode}`} className="font-medium underline">
                    {orderCode}
                  </Link>
                  : {KIND_LABELS[kind]}
                </li>
              ))}
            </ul>
          </td>
        </tr>
      ))}
    </DataTable>
  )
}
