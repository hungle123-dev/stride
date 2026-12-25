import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useProducts } from '@/features/catalog/api/use-products.ts'
import { productDetailPath } from '@/features/catalog/utils/catalog-links.ts'

const WAIT_MS = 250

/** Vài sản phẩm khớp chữ đang gõ (FR-CAT-06), dưới ô tìm kiếm. Enter vẫn mở cả danh sách. */
export function SearchSuggestions({ q, onPick }: { q: string; onPick: () => void }) {
  // Chờ khách ngừng gõ, để mỗi phím không thành một lần gọi API
  const [settled, setSettled] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setSettled(q), WAIT_MS)
    return () => clearTimeout(timer)
  }, [q])
  if (settled.length < 2) return null
  return <Results q={settled} onPick={onPick} />
}

function Results({ q, onPick }: { q: string; onPick: () => void }) {
  const found = useProducts(new URLSearchParams({ q, limit: '5' }).toString())
  const cards = found.data?.data ?? []
  if (cards.length === 0) return null
  return (
    <ul
      aria-label="Gợi ý sản phẩm"
      className="absolute top-full right-0 z-30 mt-2 w-full min-w-72 rounded-[10px] bg-white py-2 text-ink shadow-float"
    >
      {cards.map((card) => (
        <li key={card.styleCode}>
          <Link
            to={productDetailPath(card.productSlug, card.styleCode)}
            onClick={onPick}
            className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-neutral-100"
          >
            <img src={card.image?.url} alt="" className="size-10 bg-neutral-100 object-cover" />
            <span className="min-w-0">
              <span className="block truncate font-medium">{card.name}</span>
              <span className="block truncate text-neutral-500">{card.subtitle}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
