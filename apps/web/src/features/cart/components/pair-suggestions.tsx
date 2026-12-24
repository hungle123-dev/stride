import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Icon } from '@/components/display/icon.tsx'
import { fetchPairings, type CartLine } from '@/features/cart/api/cart-api.ts'
import { productDetailPath } from '@/features/catalog/index.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

/** "Gợi ý phối cùng" trong ngăn kéo giỏ (FR-CART-08); không có gợi ý thì không chiếm chỗ. */
export function PairSuggestions({ lines }: { lines: CartLine[] }) {
  const slugs = [...new Set(lines.map((line) => line.productSlug))].toSorted().join(',')
  const pairings = useQuery({
    queryKey: ['pairings', slugs],
    queryFn: ({ signal }) => fetchPairings(slugs, signal),
    enabled: slugs !== '',
  })
  const cards = pairings.data?.data ?? []
  if (cards.length === 0) return null
  return (
    <section className="py-5">
      <h3 className="mb-3 font-bold">Gợi ý phối cùng</h3>
      <ul>
        {cards.map((card) => (
          <li key={card.productSlug}>
            <Link
              to={productDetailPath(card.productSlug, card.styleCode)}
              className="flex items-center gap-3 py-3 text-sm"
            >
              {card.image && (
                <img src={card.image.url} alt="" className="size-19 bg-neutral-100 object-cover" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{card.name}</span>
                <span className="block text-neutral-500">
                  {card.subtitle} · {formatVnd(card.salePrice ?? card.price)}
                </span>
              </span>
              <Icon name="arrow-right" className="size-5" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
