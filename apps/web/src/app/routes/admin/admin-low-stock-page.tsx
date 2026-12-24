import { useSearchParams, type SetURLSearchParams } from 'react-router'
import { Button } from '@/components/actions/button.tsx'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { INLINE_FIELD_CLASS } from '@/components/forms/field-class.ts'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { DEFAULT_THRESHOLD, LowStockTable, useLowStock } from '@/features/admin/index.ts'
import { readText } from '@/utils/form-data.ts'
import { readPage, withParam } from '@/utils/url-params.ts'

/** `/admin/ton-kho?threshold&page` (WEB-15, FR-ADM-04): size đang bán có tồn ≤ ngưỡng, ít nhất trước. */
export function AdminLowStockPage() {
  const [params, setParams] = useSearchParams()
  const threshold = readThreshold(params)
  const page = readPage(params)
  const rows = useLowStock(threshold, page)

  return (
    <section className="space-y-6">
      <title>Sắp hết hàng | Quản trị Stride</title>
      <PageHeading
        title="Sắp hết hàng"
        subtitle={
          rows.data &&
          `${rows.data.meta.total} size còn từ ${threshold} trở xuống · tồn ít nhất trước`
        }
      >
        <ThresholdForm
          key={threshold}
          threshold={threshold}
          params={params}
          setParams={setParams}
        />
      </PageHeading>
      {rows.isPending ? (
        <LoadingMessage />
      ) : rows.isError ? (
        <ErrorMessage what="tồn kho" error={rows.error} />
      ) : rows.data.meta.total === 0 ? (
        <p>Không có size nào đang bán có tồn từ {threshold} trở xuống.</p>
      ) : (
        <>
          <LowStockTable skus={rows.data.data} />
          <Pagination params={params} page={page} totalPages={rows.data.meta.totalPages} />
        </>
      )}
    </section>
  )
}

function readThreshold(params: URLSearchParams): number {
  const value = Number.parseInt(params.get('threshold') ?? '', 10)
  // Cùng khoảng 0–1000 với API (05-api mục 4.6), để URL gõ tay không thành lỗi 400
  return Number.isInteger(value) && value >= 0 && value <= 1000 ? value : DEFAULT_THRESHOLD
}

function ThresholdForm({
  threshold,
  params,
  setParams,
}: {
  threshold: number
  params: URLSearchParams
  setParams: SetURLSearchParams
}) {
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        const value = readText(new FormData(event.currentTarget), 'threshold')
        setParams(withParam(params, 'threshold', value))
      }}
    >
      <div className="flex items-center gap-2">
        <label htmlFor="low-stock-threshold" className="text-sm font-medium">
          Ngưỡng: còn ≤
        </label>
        <input
          id="low-stock-threshold"
          name="threshold"
          type="number"
          min={0}
          max={1000}
          defaultValue={threshold}
          className={`${INLINE_FIELD_CLASS} w-20`}
        />
      </div>
      <Button type="submit" variant="secondary" size="sm">
        Xem
      </Button>
    </form>
  )
}
