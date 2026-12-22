import { createHash } from 'node:crypto'

// Namespace riêng của Stride cho UUID v5 (RFC 9562): cùng khoá luôn cho cùng id.
const NAMESPACE = Buffer.from('6f1c2d3e4a5b46c7b8d9e0f1a2b3c4d5', 'hex')

/** UUID v5 suy ra từ một khoá, ví dụ `colorway:SR2-001`. Chạy lại seed thì id không đổi. */
export function seedId(key: string): string {
  const hash = createHash('sha1').update(NAMESPACE).update(key).digest()
  hash[6] = (hash[6]! & 0x0f) | 0x50 // version 5
  hash[8] = (hash[8]! & 0x3f) | 0x80 // variant RFC 9562
  const hex = hash.subarray(0, 16).toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** Bộ sinh số giả ngẫu nhiên mulberry32: cùng seed thì cùng dãy số. */
export function createRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

/** Số nguyên ngẫu nhiên trong [min, max]. */
export function randomInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1))
}
