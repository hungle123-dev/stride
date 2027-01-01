import type { Gender } from './catalog.ts'
import { plain } from './plain-text.ts'
import { takePrice, type PriceRange } from './search-price.ts'
import { SIZE_PATTERN } from './size.ts'

/** Câu khách gõ, đã hiểu (FR-CAT-06). Các phần kết hợp bằng VÀ; nhiều giới tính thì bằng HOẶC. */
export interface SearchQuery {
  /** Chữ thường, không dấu: từ nào cũng phải khớp */
  words: string[]
  sizes: string[]
  /** Slug danh mục */
  categories: string[]
  genders: Gender[]
  /** So theo giá bán (BR-02) */
  price: PriceRange
}

type Meaning = { words: string } | { category: string } | { gender: Gender }

/**
 * Cách khách gọi → cách cửa hàng gọi. Khách tìm hụt một từ thì thêm một dòng ở đây.
 * Viết đủ dấu: câu gõ không dấu vẫn khớp, còn gõ có dấu thì phải đúng dấu ("ba lô" khác "ba lỗ").
 */
const PHRASES: Record<string, Meaning> = {
  'quần đùi': { words: 'quần short' },
  'quần sọt': { words: 'quần short' },
  'quần soóc': { words: 'quần short' },
  'áo phông': { words: 'áo thun' },
  'áo hoodie': { words: 'hoodie' },
  sneaker: { words: 'giày' },
  sneakers: { words: 'giày' },
  giầy: { words: 'giày' },
  vớ: { words: 'tất' },
  nón: { words: 'mũ' },
  'đá banh': { words: 'bóng đá' },
  'ba lô': { words: 'balo' },
  'air flow': { words: 'airflow' },
  // Giữ nguyên, để "ao ba lo" gõ không dấu không thành "áo balo"
  'áo ba lỗ': { words: 'áo ba lỗ' },
  // Nhóm nhiều từ: so từng từ thì "áo" ra cả quần
  'quần áo': { category: 'quan-ao' },
  'phụ kiện': { category: 'phu-kien' },
  nam: { gender: 'MEN' },
  nữ: { gender: 'WOMEN' },
  'trẻ em': { gender: 'KIDS' },
  'trẻ con': { gender: 'KIDS' },
  'em bé': { gender: 'KIDS' },
  bé: { gender: 'KIDS' },
}

/** Từ không giúp phân biệt món hàng nào. */
const FILLERS = ['màu', 'cho', 'loại', 'đôi', 'chiếc', 'size', 'giá']
/** Số chỉ là size khi đứng sau một trong các từ này: "pace runner 2" không phải size 2. */
const SIZE_MARKERS = ['size', 'sz', 'cỡ']

/** Gõ đúng dấu, hoặc gõ không dấu. */
const isTyped = (typed: string | undefined, word: string): boolean =>
  typed === word || typed === plain(word)

// Cụm dài trước: "áo ba lỗ" phải được xét trước "ba lô"
const ENTRIES = Object.entries(PHRASES)
  .map(([phrase, meaning]) => ({ parts: phrase.split(' '), meaning }))
  .toSorted((a, b) => b.parts.length - a.parts.length)

/** Tách câu thành từ, cùng bộ dấu mà trigger của `search_text` đổi thành khoảng trắng. */
const tokenize = (q: string): string[] =>
  q
    .toLowerCase()
    .normalize('NFC')
    .replace(/(\d),(\d)/g, '$1.$2')
    .split(/[\s/(),|]+/)
    .filter(Boolean)

/** Hiểu câu khách gõ: giá, giới tính, size, từ đồng nghĩa, từ thừa. Không hiểu gì thêm thì mọi từ giữ nguyên. */
export function parseSearch(q: string): SearchQuery {
  const { rest, price } = takePrice(q)
  const tokens = tokenize(rest)
  const words: string[] = []
  const sizes: string[] = []
  const categories: string[] = []
  const genders: Gender[] = []
  let at = 0
  while (at < tokens.length) {
    const token = tokens[at]!
    const size = tokens[at + 1]?.toUpperCase()
    const entry = ENTRIES.find(({ parts }) =>
      parts.every((part, i) => isTyped(tokens[at + i], part)),
    )
    if (size && SIZE_PATTERN.test(size) && SIZE_MARKERS.some((word) => isTyped(token, word))) {
      sizes.push(size)
      at += 2
    } else if (entry) {
      if ('category' in entry.meaning) categories.push(entry.meaning.category)
      else if ('gender' in entry.meaning) genders.push(entry.meaning.gender)
      else words.push(...entry.meaning.words.split(' '))
      at += entry.parts.length
    } else {
      if (!FILLERS.some((word) => isTyped(token, word))) words.push(token)
      at += 1
    }
  }
  const understood =
    words.length + sizes.length + categories.length + genders.length > 0 ||
    Object.keys(price).length > 0
  // Câu chỉ có từ thừa ("màu"): tìm đúng từ đó thay vì bỏ hết điều kiện
  const kept = understood ? words : tokens
  return { words: [...new Set(kept.map(plain))], sizes, categories, genders, price }
}
