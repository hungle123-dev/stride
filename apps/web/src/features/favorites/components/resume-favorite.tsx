import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useSession } from '@/features/auth/index.ts'
import { messageFor } from '@/utils/message-for.ts'
import { useToggleFavorite } from '../api/use-favorites.ts'

/** Chỉ nhận ý định lưu từ lịch sử điều hướng của tab, không đọc từ URL. */
export function ResumeFavorite() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useSession()
  const { mutate, isError, error, reset } = useToggleFavorite()
  useEffect(() => reset(), [location.pathname, reset])
  const handled = useRef<string | undefined>(undefined)
  const slug = (location.state as { favoriteSlug?: string } | null)?.favoriteSlug
  useEffect(() => {
    if (
      !user ||
      !slug ||
      handled.current === location.key ||
      ['/dang-nhap', '/dang-ky'].includes(location.pathname)
    )
      return
    handled.current = location.key
    void navigate(location.pathname + location.search + location.hash, {
      replace: true,
      state: null,
      preventScrollReset: true,
    })
    mutate({ slug, favorite: true })
  }, [location, mutate, navigate, slug, user])
  return isError ? (
    <p role="alert" className="mb-4 text-sm text-danger">
      {messageFor(
        error,
        { FAVORITES_FULL: 'Danh sách yêu thích đã đủ 100 sản phẩm. Hãy bỏ bớt trước khi thêm.' },
        'Chưa lưu được sản phẩm. Hãy bấm lại biểu tượng trái tim.',
      )}
    </p>
  ) : null
}
