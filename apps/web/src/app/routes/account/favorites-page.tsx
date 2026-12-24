import { useSearchParams } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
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
      <title>Yêu thích | Stride</title>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="font-display-caps text-5xl">Yêu thích</h1>
        {favorites.data && favorites.data.meta.total > 0 && (
          <p className="text-sm text-neutral-500">
            {favorites.data.meta.total} sản phẩm · tối đa 100
          </p>
        )}
      </div>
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
      <div className="space-y-6 rounded-xl bg-neutral-100 px-6 py-15 text-center">
        <p>Bạn chưa lưu sản phẩm nào. Bấm hình trái tim trên sản phẩm để lưu lại.</p>
        <ButtonLink to={productListPath()}>Xem sản phẩm</ButtonLink>
      </div>
    )
  }
  return (
    <>
      <ul
        aria-label="Sản phẩm yêu thích"
        className="grid grid-cols-2 gap-x-3 gap-y-9 md:grid-cols-3"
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
