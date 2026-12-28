import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '@/components/actions/button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { PromoCodeSheet, PromoCodeTable, usePromoCodes } from '@/features/admin/index.ts'
import { readPage } from '@/utils/url-params.ts'

/** `/admin/ma-giam-gia?page` (FR-ADM-11): tạo, xem, bật tắt mã giảm giá. */
export function AdminPromoPage() {
  const [params] = useSearchParams()
  const page = readPage(params)
  const codes = usePromoCodes(page)
  const [adding, setAdding] = useState(false)
  return (
    <section className="space-y-6">
      <title>Mã giảm giá | Quản trị Stride</title>
      <PageHeading title="Mã giảm giá" subtitle="Giảm trên tiền hàng, không giảm phí giao.">
        <Button onClick={() => setAdding(true)}>
          <Icon name="plus" className="mr-2 size-4" />
          Thêm mã
        </Button>
      </PageHeading>
      {codes.isPending ? (
        <LoadingMessage />
      ) : codes.isLoadingError ? (
        <ErrorMessage what="mã giảm giá" error={codes.error} />
      ) : codes.data.meta.total === 0 ? (
        <EmptyState icon="tag" title="Chưa có mã nào" />
      ) : (
        <>
          <PromoCodeTable codes={codes.data.data} />
          <Pagination params={params} page={page} totalPages={codes.data.meta.totalPages} />
        </>
      )}
      {adding && <PromoCodeSheet onClose={() => setAdding(false)} />}
    </section>
  )
}
