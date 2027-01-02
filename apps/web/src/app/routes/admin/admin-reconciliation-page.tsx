import { PageHeading } from '@/components/display/page-heading.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { ReconciliationTable, useReconciliations } from '@/features/admin/index.ts'

/** `/admin/doi-soat` (FR-PAY-08): kết quả so giao dịch với VNPay, 30 ngày gần nhất. */
export function AdminReconciliationPage() {
  const days = useReconciliations()
  return (
    <section className="space-y-6">
      <title>Đối soát | Quản trị Stride</title>
      <PageHeading title="Đối soát" subtitle="So giao dịch mỗi ngày với VNPay, 30 ngày gần nhất." />
      {days.isPending ? (
        <LoadingMessage />
      ) : days.isLoadingError ? (
        <ErrorMessage what="kết quả đối soát" error={days.error} />
      ) : days.data.data.length === 0 ? (
        <EmptyState icon="clock" title="Chưa có ngày nào được đối soát" />
      ) : (
        <ReconciliationTable rows={days.data.data} />
      )}
    </section>
  )
}
