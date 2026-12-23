import { useLocation, useNavigate } from 'react-router'
import { messageFor } from '../../shared/message-for.ts'
import { NoticeText } from '../../shared/ui/notice-text.tsx'
import { loginPath, useSession } from '../auth/index.ts'
import { useFavoriteSlugs, useToggleFavorite } from './use-favorites.ts'

const ERRORS = {
  FAVORITES_FULL: 'Danh sách yêu thích đã đủ 100 sản phẩm. Hãy bỏ bớt trước khi thêm.',
  NOT_FOUND: 'Sản phẩm này không còn bán.',
}

/**
 * Nút tim (WEB-24, FR-FAV-03). Tên cố định, trạng thái nằm ở `aria-pressed`, nên trình đọc màn
 * hình đọc "Yêu thích Stride Pace, nút bật, đã nhấn". Chưa đăng nhập thì sang trang đăng nhập
 * rồi quay lại đúng trang này.
 */
export function FavoriteButton({ slug, productName }: { slug: string; productName: string }) {
  const { user, isPending } = useSession()
  const slugs = useFavoriteSlugs()
  const toggle = useToggleFavorite()
  const navigate = useNavigate()
  const location = useLocation()
  const pressed = slugs.data?.has(slug) ?? false

  const onClick = () => {
    if (user === null) {
      void navigate(loginPath(location))
      return
    }
    toggle.mutate({ slug, favorite: !pressed })
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        aria-pressed={pressed}
        aria-label={`Yêu thích ${productName}`}
        disabled={isPending}
        onClick={onClick}
        className="rounded-full bg-white p-2 shadow-sm hover:bg-neutral-100 disabled:opacity-50"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5">
          <path
            d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z"
            fill={pressed ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {toggle.isError && (
        <div className="max-w-56 bg-white px-2 py-1 text-right shadow-sm">
          <NoticeText
            notice={{
              tone: 'error',
              text: messageFor(toggle.error, ERRORS, 'Chưa lưu được. Hãy thử lại.'),
            }}
          />
        </div>
      )}
    </div>
  )
}
