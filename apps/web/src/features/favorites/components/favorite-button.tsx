import { useLocation, useNavigate } from 'react-router'
import { IconButton } from '@/components/actions/icon-button.tsx'
import { TextButton } from '@/components/actions/text-button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { NoticeText } from '@/components/feedback/notice-text.tsx'
import { loginPath, useSession } from '@/features/auth/index.ts'
import { useFavoriteSlugs, useToggleFavorite } from '@/features/favorites/api/use-favorites.ts'
import { messageFor } from '@/utils/message-for.ts'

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
  /** `round` trên ảnh sản phẩm, `outline` có viền trong giỏ, `text` cạnh tên ở trang chi tiết. */
  look?: 'round' | 'outline' | 'text'
}) {
  const { user, isPending } = useSession()
  const slugs = useFavoriteSlugs()
  const toggle = useToggleFavorite()
  const navigate = useNavigate()
  const location = useLocation()
  const pressed = slugs.data?.has(slug) ?? false

  const onClick = () => {
    // Đang gửi thì bỏ qua lần bấm; không dùng `disabled` để nút giữ được focus
    if (toggle.isPending) return
    if (user === null) {
      void navigate(loginPath(location), { state: { favoriteSlug: slug } })
      return
    }
    toggle.mutate({ slug, favorite: !pressed })
  }

  const label = `Yêu thích ${productName}`
  const toggleProps = {
    'aria-pressed': pressed,
    'aria-label': label,
    disabled: isPending || (user !== null && slugs.isPending),
    'aria-disabled': toggle.isPending,
    onClick,
  }
  const heart = <Icon name="heart" filled={pressed} className="size-5.5" />
  return (
    <div className="flex flex-col items-end gap-1">
      {look === 'text' ? (
        <TextButton {...toggleProps} className="flex min-h-11 shrink-0 items-center gap-2">
          Yêu thích
          {heart}
        </TextButton>
      ) : (
        <IconButton {...toggleProps} label={label} tone={look === 'outline' ? 'outline' : 'white'}>
          {heart}
        </IconButton>
      )}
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
