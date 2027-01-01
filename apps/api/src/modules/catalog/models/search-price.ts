import { plain } from './plain-text.ts'

export interface PriceRange {
  min?: number
  max?: number
}

const THOUSAND = new Set(['k', 'nghin', 'ngan'])
const MILLION = new Set(['tr', 'trieu', 'cu'])
// "500k", "1tr5", "2 triệu rưỡi", "1.500.000đ", "3" (đơn vị lấy theo số đứng sau)
const AMOUNT = String.raw`(\d+(?:[.,]\d+)*)\s*(nghin|ngan|trieu|dong|vnd|tr|cu|k|d)?(?:\s*(ruoi|\d)(?!\d))?(?![a-z\d])`
const BELOW = 'duoi|toi da|khong qua|it hon|re hon|<'
const ABOVE = 'tren|toi thieu|hon|tu|>'
const ABOUT = 'khoang|tam|co'
const PRICE = new RegExp(
  String.raw`(?<![a-z\d])(?:(${BELOW}|${ABOVE}|${ABOUT})\s*)?${AMOUNT}(?:\s*(?:den|toi|-)\s*${AMOUNT})?`,
  'g',
)
/** Số trần nhỏ hơn mức này là cự ly hay số đời máy: "giày chạy 10k", "pace runner 2". */
const SMALLEST_BARE_PRICE = 100_000
/** "tầm 2 triệu" nhận giá lệch chừng này. */
const ABOUT_MARGIN = 0.2

interface Amount {
  digits: string
  unit: string | undefined
  tail: string | undefined
}

/** Ra đồng; `undefined` khi chỉ là một con số, không phải tiền. */
function toVnd({ digits, unit, tail }: Amount): number | undefined {
  const grouped = /^\d{1,3}(?:[.,]\d{3})+$/.test(digits)
  const value = Number(grouped ? digits.replace(/[.,]/g, '') : digits.replace(',', '.'))
  if (Number.isNaN(value)) return undefined
  if (unit && THOUSAND.has(unit)) return Math.round(value * 1000)
  if (unit && MILLION.has(unit)) {
    return Math.round((value + (tail === 'ruoi' ? 0.5 : Number(tail ?? 0) / 10)) * 1_000_000)
  }
  return grouped || unit || value >= SMALLEST_BARE_PRICE ? value : undefined
}

function toRange(sign: string | undefined, from: number, to: number | undefined): PriceRange {
  const is = (words: string) => sign !== undefined && words.split('|').includes(sign)
  if (to !== undefined) return { min: Math.min(from, to), max: Math.max(from, to) }
  if (is(BELOW)) return { max: from }
  if (is(ABOVE)) return { min: from }
  return {
    min: Math.round(from * (1 - ABOUT_MARGIN)),
    max: Math.round(from * (1 + ABOUT_MARGIN)),
  }
}

/** Tách giá khỏi câu tìm: "áo nữ dưới 500k" → "áo nữ" và tối đa 500.000đ. */
export function takePrice(q: string): { rest: string; price: PriceRange } {
  const text = q.normalize('NFC')
  // Bỏ dấu không đổi số ký tự, nên vị trí tìm thấy dùng được cho câu gốc
  for (const match of plain(text).matchAll(PRICE)) {
    const [whole, sign, d1, u1, t1, d2, u2, t2] = match
    const last = d2 === undefined ? undefined : toVnd({ digits: d2, unit: u2, tail: t2 })
    if (d2 !== undefined && last === undefined) continue
    // "từ 3 đến 4 triệu": số đầu lấy đơn vị của số sau
    const first = toVnd({ digits: d1!, unit: u1 ?? u2, tail: t1 })
    const isBare = sign === undefined && last === undefined
    if (first === undefined || (isBare && first < SMALLEST_BARE_PRICE)) continue
    const rest = `${text.slice(0, match.index)} ${text.slice(match.index + whole.length)}`
    return { rest, price: toRange(sign, first, last) }
  }
  return { rest: text, price: {} }
}
