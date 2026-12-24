import { Link, useSearchParams } from 'react-router'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
import { Pagination } from '@/components/ui/pagination.tsx'
import { ProductCard, productListPath } from '@/features/catalog/index.ts'
import { useFavorites } from '@/features/favorites/index.ts'
import { readPage } from '@/utils/url-params.ts'

/** "Yêu thích" (WEB-24, FR-FAV-02): `/tai-khoan/yeu-thich?page=n`, mới thêm trước. */
export function FavoritesPage() {
  return (
    <section className="space-y-6">
      <title>Yêu thích | Stride</title>
      <h1 className="text-2xl font-bold">Yêu thích</h1>
      <FavoriteList />
    </section>
  )
}

function FavoriteList() {
  const [params] = useSearchParams()
  const page = readPage(params)
  const favorites = useFavorites(page)

  if (favorites.isPending) return <LoadingMessage what="danh sách yêu thích" />
  if (favorites.isError) return <ErrorMessage what="danh sách yêu thích" error={favorites.error} />
  if (favorites.data.meta.total === 0) {
    return (
      <p>
        Bạn chưa lưu sản phẩm nào. Bấm hình trái tim trên sản phẩm để lưu lại.{' '}
        <Link to={productListPath()} className="underline">
          Xem sản phẩm
        </Link>
      </p>
    )
  }
  return (
    <>
      <ul
        aria-label="Sản phẩm yêu thích"
        className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4"
      >
        {favorites.data.data.map((card) => (
          <li key={card.productSlug}>
            <ProductCard card={card} />
          </li>
        ))}
      </ul>
      <Pagination params={params} page={page} totalPages={favorites.data.meta.totalPages} />
    </>
  )
}
