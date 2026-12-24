import { Link, useSearchParams, type SetURLSearchParams } from 'react-router'
import { Button } from '@/components/ui/button.tsx'
import { DataTable } from '@/components/ui/data-table.tsx'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { INLINE_FIELD_CLASS } from '@/components/ui/field-class.ts'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
import { PageHeading } from '@/components/ui/page-heading.tsx'
import { Pagination } from '@/components/ui/pagination.tsx'
import { DEFAULT_THRESHOLD, StockEditor, useLowStock } from '@/features/admin/index.ts'
import { readText } from '@/utils/form-data.ts'
import { readPage, withParam } from '@/utils/url-params.ts'

function readThreshold(params: URLSearchParams): number {
  const value = Number.parseInt(params.get('threshold') ?? '', 10)
  // Cùng khoảng 0–1000 với API (05-api mục 4.6), để URL gõ tay không thành lỗi 400
  return Number.isInteger(value) && value >= 0 && value <= 1000 ? value : DEFAULT_THRESHOLD
}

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
          <DataTable
            columns={[
              { label: 'Sản phẩm' },
              { label: 'Phối màu' },
              { label: 'Size' },
              { label: 'Tồn hiện tại' },
              { label: 'Cập nhật tồn' },
            ]}
          >
            {rows.data.data.map((sku) => (
              <tr key={sku.id}>
                <td>
                  <Link
                    to={`/admin/san-pham/${sku.colorway.product.id}`}
                    className="font-medium hover:text-neutral-500"
                  >
                    {sku.colorway.product.name}
                  </Link>
                </td>
                <td>
                  {sku.colorway.styleCode} · {sku.colorway.name}
                </td>
                <td>{sku.size}</td>
                <td className="font-medium whitespace-nowrap">
                  <span
                    aria-hidden="true"
                    className={`mr-2 inline-block size-1.5 rounded-full align-middle ${sku.stock === 0 ? 'bg-danger' : 'bg-accent'}`}
                  />
                  {sku.stock === 0 ? <span className="text-danger">Hết hàng</span> : sku.stock}
                </td>
                <td>
                  <StockEditor
                    sku={sku}
                    label={`Tồn ${sku.colorway.styleCode} size ${sku.size}`}
                    hideLabel
                  />
                </td>
              </tr>
            ))}
          </DataTable>
          <Pagination params={params} page={page} totalPages={rows.data.meta.totalPages} />
        </>
      )}
    </section>
  )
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
