import { useSearchParams } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { ProductCard, productListPath } from '@/features/catalog/index.ts'
import { useFavorites } from '@/features/favorites/index.ts'
import { readPage } from '@/utils/url-params.ts'

/** "Yêu thích" (WEB-24, FR-FAV-02): `/tai-khoan/yeu-thich?page=n`, mới thêm trước. */
export function FavoritesPage() {
  const [params] = useSearchParams()
  const page = readPage(params)
  const favorites = useFavorites(page)
  return (
    <section className="space-y-9">
      <title>Yêu thích | Stride</title>
      <h1 className="text-4xl font-semibold">
        Yêu thích{favorites.data && ` (${favorites.data.meta.total})`}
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
  if (favorites.isLoadingError)
    return <ErrorMessage what="danh sách yêu thích" error={favorites.error} />
  if (favorites.data.meta.total === 0) {
    return (
      <EmptyState title="Chưa có sản phẩm yêu thích">
        <ButtonLink to={productListPath()}>Xem sản phẩm</ButtonLink>
      </EmptyState>
    )
  }
  return (
    <>
      <h2 className="sr-only">Sản phẩm đã lưu</h2>
      <ul
        aria-label="Sản phẩm yêu thích"
        className="grid grid-cols-2 gap-x-3 gap-y-9 md:grid-cols-3"
      >
        {favorites.data.data.map((card) => (
          <li key={card.productSlug}>
            <ProductCard card={card} showSizeLink />
          </li>
        ))}
      </ul>
      <Pagination params={params} page={page} totalPages={favorites.data.meta.totalPages} />
    </>
  )
}
