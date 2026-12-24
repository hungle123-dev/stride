import { useSearchParams } from 'react-router'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { PromoCodeForm, PromoCodeTable, usePromoCodes } from '@/features/admin/index.ts'
import { readPage } from '@/utils/url-params.ts'

/** `/admin/ma-giam-gia?page` (FR-ADM-11): tạo, xem, bật tắt mã giảm giá. */
export function AdminPromoPage() {
  const [params] = useSearchParams()
  const page = readPage(params)
  const codes = usePromoCodes(page)
  return (
    <section className="space-y-6">
      <title>Mã giảm giá | Quản trị Stride</title>
      <PageHeading title="Mã giảm giá" subtitle="Giảm trên tiền hàng, không giảm phí giao." />
      <PromoCodeForm />
      {codes.isPending ? (
        <LoadingMessage />
      ) : codes.isError ? (
        <ErrorMessage what="mã giảm giá" error={codes.error} />
      ) : codes.data.meta.total === 0 ? (
        <p>Chưa có mã nào.</p>
      ) : (
        <>
          <PromoCodeTable codes={codes.data.data} />
          <Pagination params={params} page={page} totalPages={codes.data.meta.totalPages} />
        </>
      )}
    </section>
  )
}
