import { Link } from 'react-router'
import { withParam } from '../../lib/listing-params.ts'

/** Phân trang bằng liên kết thật, để mở tab mới và nút Back hoạt động. */
export function Pagination({
  params,
  page,
  totalPages,
}: {
  params: URLSearchParams
  page: number
  totalPages: number
}) {
  if (totalPages <= 1) return null
  const href = (target: number) =>
    `?${withParam(params, 'page', target === 1 ? '' : String(target))}`
  return (
    <nav aria-label="Phân trang" className="mt-8 flex items-center justify-center gap-6 text-sm">
      {page > 1 ? (
        <Link to={href(page - 1)} className="underline">
          Trang trước
        </Link>
      ) : (
        <span aria-hidden="true" className="text-neutral-400">
          Trang trước
        </span>
      )}
      <span aria-current="page">
        Trang {page} / {totalPages}
      </span>
      {page < totalPages ? (
        <Link to={href(page + 1)} className="underline">
          Trang sau
        </Link>
      ) : (
        <span aria-hidden="true" className="text-neutral-400">
          Trang sau
        </span>
      )}
    </nav>
  )
}
