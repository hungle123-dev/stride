import { useLocation, useNavigate } from 'react-router'
import { messageFor } from '../../shared/message-for.ts'
import { Icon } from '../../shared/ui/icon.tsx'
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
        className="grid size-11 place-items-center rounded-full bg-white hover:bg-neutral-200 disabled:opacity-50 motion-safe:transition-colors"
      >
        <Icon name="heart" filled={pressed} className="size-5.5" />
      </button>
      {toggle.isError && (
        <div className="max-w-56 rounded-xl bg-white px-3 py-2 text-right shadow-float">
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
