import { Link, useSearchParams, type SetURLSearchParams } from 'react-router'
import { Button } from '@/components/ui/button.tsx'
import { DataTable } from '@/components/ui/data-table.tsx'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { INLINE_FIELD_CLASS } from '@/components/ui/field-class.ts'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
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
      <h1 className="text-3xl font-medium">Sắp hết hàng</h1>
      <ThresholdForm key={threshold} threshold={threshold} params={params} setParams={setParams} />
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
              { label: 'Tồn' },
            ]}
          >
            {rows.data.data.map((sku) => (
              <tr key={sku.id} className="align-top">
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
      className="flex items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        const value = readText(new FormData(event.currentTarget), 'threshold')
        setParams(withParam(params, 'threshold', value))
      }}
    >
      <div className="space-y-1">
        <label htmlFor="low-stock-threshold" className="block text-sm font-medium">
          Tồn từ bao nhiêu trở xuống
        </label>
        <input
          id="low-stock-threshold"
          name="threshold"
          type="number"
          min={0}
          max={1000}
          defaultValue={threshold}
          className={`${INLINE_FIELD_CLASS} w-32`}
        />
      </div>
      <Button type="submit" variant="secondary">
        Xem
      </Button>
    </form>
  )
}
