import { useLocation, useNavigate } from 'react-router'
import { buttonClass } from '@/components/actions/button-class.ts'
import { Icon } from '@/components/display/icon.tsx'
import { NoticeText } from '@/components/feedback/notice-text.tsx'
import { loginPath, useSession } from '@/features/auth/index.ts'
import { useFavoriteSlugs, useToggleFavorite } from '@/features/favorites/api/use-favorites.ts'
import { messageFor } from '@/utils/message-for.ts'

const ROUND =
  'grid size-11 place-items-center rounded-full bg-white hover:bg-neutral-200 disabled:opacity-50 motion-safe:transition-colors'
const LOOKS = {
  round: ROUND,
  outline: `${ROUND} border border-neutral-300 hover:border-ink`,
  // Màn hẹp: nút tròn cạnh "Thêm vào giỏ"; màn rộng: nút viên thuốc kín bề ngang, có chữ
  wide: `${buttonClass({ variant: 'secondary', size: 'block' })} gap-2 max-lg:w-14.5 max-lg:px-0`,
}

const ERRORS = {
  FAVORITES_FULL: 'Danh sách yêu thích đã đủ 100 sản phẩm. Hãy bỏ bớt trước khi thêm.',
  NOT_FOUND: 'Sản phẩm này không còn bán.',
}

/**
 * Nút tim (WEB-24, FR-FAV-03). Tên cố định, trạng thái nằm ở `aria-pressed`, nên trình đọc màn
 * hình đọc "Yêu thích Stride Pace, nút bật, đã nhấn". Chưa đăng nhập thì sang trang đăng nhập
 * rồi quay lại đúng trang này.
 */
export function FavoriteButton({
  slug,
  productName,
  look = 'round',
}: {
  slug: string
  productName: string
  /** `round` trên ảnh sản phẩm, `outline` có viền trong giỏ, `wide` ở trang chi tiết. */
  look?: keyof typeof LOOKS
}) {
  const { user, isPending } = useSession()
  const slugs = useFavoriteSlugs()
  const toggle = useToggleFavorite()
  const navigate = useNavigate()
  const location = useLocation()
  const wide = look === 'wide'
  const pressed = slugs.data?.has(slug) ?? false

  const onClick = () => {
    if (user === null) {
      void navigate(loginPath(location))
      return
    }
    toggle.mutate({ slug, favorite: !pressed })
  }

  return (
    <div className={`flex flex-col gap-1 ${wide ? 'items-stretch' : 'items-end'}`}>
      <button
        type="button"
        aria-pressed={pressed}
        aria-label={`Yêu thích ${productName}`}
        disabled={isPending}
        onClick={onClick}
        className={LOOKS[look]}
      >
        {wide && <span className="max-lg:hidden">{pressed ? 'Đã lưu' : 'Yêu thích'}</span>}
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
