import { useLocation, useNavigate } from 'react-router'
import { buttonClass } from '@/components/ui/button-class.ts'
import { Icon } from '@/components/ui/icon.tsx'
import { loginPath, useSession } from '@/features/auth/index.ts'
import {
  rememberFavorite,
  useFavoriteSlugs,
  useToggleFavorite,
} from '@/features/favorites/api/use-favorites.ts'
import { toastRemoved, toastSaved } from '@/features/favorites/utils/favorite-toasts.ts'

const ROUND =
  'grid size-11 place-items-center rounded-full bg-white hover:bg-neutral-200 disabled:opacity-50 motion-safe:transition-colors'
const LOOKS = {
  round: ROUND,
  outline: `${ROUND} border border-neutral-300 hover:border-ink`,
  // Màn hẹp: nút tròn cạnh "Thêm vào giỏ"; màn rộng: nút viên thuốc kín bề ngang, có chữ
  wide: `${buttonClass({ variant: 'secondary', size: 'block' })} gap-2 max-lg:w-14.5 max-lg:px-0`,
}

/**
 * Nút tim (WEB-24, FR-FAV-03). Tên cố định, trạng thái nằm ở `aria-pressed`, nên trình đọc màn
 * hình đọc "Yêu thích Stride Pace, nút bật, đã nhấn". Chưa đăng nhập thì sang trang đăng nhập
 * rồi quay lại đúng trang này, sản phẩm được lưu luôn.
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
      rememberFavorite(slug)
      void navigate(loginPath(location))
      return
    }
    // Báo ngay lúc bấm, như màu nút tim: bỏ tim ở trang "Yêu thích" thì thẻ biến mất trước khi có trả lời
    if (pressed) toastRemoved(() => toggle.mutate({ slug, favorite: true }))
    else toastSaved()
    toggle.mutate({ slug, favorite: !pressed })
  }

  return (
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
  )
}
