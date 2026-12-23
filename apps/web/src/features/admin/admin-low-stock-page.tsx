import { Link, useSearchParams, type SetURLSearchParams } from 'react-router'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { Pagination } from '../../shared/ui/pagination.tsx'
import { withParam } from '../../shared/url-params.ts'
import { DEFAULT_THRESHOLD } from './admin-inventory-api.ts'
import { StockEditor } from './stock-editor.tsx'
import { useLowStock } from './use-inventory.ts'

function readThreshold(params: URLSearchParams): number {
  const value = Number.parseInt(params.get('threshold') ?? '', 10)
  // Cùng khoảng 0–1000 với API (05-api mục 4.6), để URL gõ tay không thành lỗi 400
  return Number.isInteger(value) && value >= 0 && value <= 1000 ? value : DEFAULT_THRESHOLD
}

/** `/admin/ton-kho?threshold&page` (WEB-15, FR-ADM-04): size đang bán có tồn ≤ ngưỡng, ít nhất trước. */
export function AdminLowStockPage() {
  const [params, setParams] = useSearchParams()
  const threshold = readThreshold(params)
  const page = Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1)
  const rows = useLowStock(threshold, page)

  return (
    <section className="space-y-6">
      <title>Sắp hết hàng | Quản trị Stride</title>
      <h1 className="text-2xl font-bold">Sắp hết hàng</h1>
      <ThresholdForm key={threshold} threshold={threshold} params={params} setParams={setParams} />
      {rows.isPending ? (
        <p>Đang tải…</p>
      ) : rows.isError ? (
        <ErrorMessage what="tồn kho" error={rows.error} />
      ) : rows.data.meta.total === 0 ? (
        <p>Không có size nào đang bán có tồn từ {threshold} trở xuống.</p>
      ) : (
        <>
          <table className="w-full border-collapse bg-white text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200">
                <th className="p-3">Sản phẩm</th>
                <th className="p-3">Phối màu</th>
                <th className="p-3">Size</th>
                <th className="p-3">Tồn</th>
              </tr>
            </thead>
            <tbody>
              {rows.data.data.map((sku) => (
                <tr key={sku.id} className="border-b border-neutral-100 align-top">
                  <td className="p-3">
                    <Link
                      to={`/admin/san-pham/${sku.colorway.product.id}`}
                      className="font-medium underline"
                    >
                      {sku.colorway.product.name}
                    </Link>
                  </td>
                  <td className="p-3">
                    {sku.colorway.styleCode} · {sku.colorway.name}
                  </td>
                  <td className="p-3">{sku.size}</td>
                  <td className="p-3">
                    <StockEditor
                      sku={sku}
                      label={`Tồn ${sku.colorway.styleCode} size ${sku.size}`}
                      hideLabel
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
        const value = String(new FormData(event.currentTarget).get('threshold') ?? '').trim()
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
          className="w-32 rounded border border-neutral-300 px-3 py-2 text-sm"
        />
      </div>
      <button type="submit" className="rounded border border-neutral-300 px-4 py-2 text-sm">
        Xem
      </button>
    </form>
  )
}
