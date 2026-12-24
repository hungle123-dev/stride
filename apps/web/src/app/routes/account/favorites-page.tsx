import { useSearchParams } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { ProductCard, productDetailPath, productListPath } from '@/features/catalog/index.ts'
import { useFavorites } from '@/features/favorites/index.ts'
import { readPage } from '@/utils/url-params.ts'

/** "Yêu thích" (WEB-24, FR-FAV-02): `/tai-khoan/yeu-thich?page=n`, mới thêm trước. */
export function FavoritesPage() {
  const [params] = useSearchParams()
  const page = readPage(params)
  const favorites = useFavorites(page)
  return (
    <section className="space-y-9">
      <title>Đã lưu | Stride</title>
      <h1 className="text-4xl font-bold">
        Đã lưu{favorites.data && ` (${favorites.data.meta.total})`}
      </h1>
      <FavoriteList favorites={favorites} params={params} page={page} />
    </section>
  )
}

interface ListProps {
  favorites: ReturnType<typeof useFavorites>
  params: URLSearchParams
  page: number
}

function FavoriteList({ favorites, params, page }: ListProps) {
  if (favorites.isPending) return <LoadingMessage what="danh sách yêu thích" />
  if (favorites.isError) return <ErrorMessage what="danh sách yêu thích" error={favorites.error} />
  if (favorites.data.meta.total === 0) {
    return (
      <EmptyState title="Chưa có sản phẩm đã lưu">
        <ButtonLink to={productListPath()}>Xem sản phẩm</ButtonLink>
      </EmptyState>
    )
  }
  return (
    <>
      <ul
        aria-label="Sản phẩm yêu thích"
        className="grid grid-cols-2 gap-x-3 gap-y-9 md:grid-cols-4"
      >
        {favorites.data.data.map((card) => (
          <li key={card.productSlug}>
            <ProductCard card={card} />
            <ButtonLink
              to={productDetailPath(card.productSlug, card.styleCode)}
              variant="secondary"
              className="mt-3 w-full"
              aria-label={`${card.isSoldOut ? 'Xem màu khác' : 'Chọn size'} ${card.name}`}
            >
              {card.isSoldOut ? 'Xem màu khác' : 'Chọn size'}
            </ButtonLink>
          </li>
        ))}
      </ul>
      <Pagination params={params} page={page} totalPages={favorites.data.meta.totalPages} />
    </>
  )
}
