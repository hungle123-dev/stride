import { Link, Navigate } from 'react-router'
import { buttonClass } from '@/components/actions/button-class.ts'
import { withParam } from '@/utils/url-params.ts'

const STEP = buttonClass({ variant: 'secondary', size: 'sm' })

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
  const href = (target: number) =>
    `?${withParam(params, 'page', target === 1 ? '' : String(target))}`
  // Xử lý xong mục cuối của trang cuối (hay gõ tay ?page=99): về trang cuối thay vì bảng rỗng
  if (totalPages > 0 && page > totalPages) return <Navigate replace to={href(totalPages)} />
  if (totalPages <= 1) return null
  return (
    <nav aria-label="Phân trang" className="mt-12 flex items-center justify-center gap-4 text-sm">
      <Step to={page > 1 ? href(page - 1) : null} label="Trang trước" />
      <span aria-current="page" className="font-medium">
        Trang {page} / {totalPages}
      </span>
      <Step to={page < totalPages ? href(page + 1) : null} label="Trang sau" />
    </nav>
  )
}

/**
 * Hết trang thì vẫn giữ chỗ nhưng ẩn với trình đọc màn hình, để bố cục không nhảy. Chữ `neutral-500`
 * chứ không nhạt hơn: Lighthouse vẫn đo tương phản phần tử `aria-hidden` (cần 4,5:1).
 */
function Step({ to, label }: { to: string | null; label: string }) {
  if (to === null) {
    return (
      <span aria-hidden="true" className={`${STEP} text-neutral-500`}>
        {label}
      </span>
    )
  }
  return (
    <Link to={to} className={STEP}>
      {label}
    </Link>
  )
}
