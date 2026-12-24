export const SIZE_GUIDE_ID = 'bang-size'

export const APPAREL_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL']

export const isShoeSize = (size: string) => /^\d/.test(size)

/** Mũ, balo… chỉ có một cỡ nên không có bảng size. */
export function hasSizeGuide(sizes: string[]): boolean {
  return sizes.some((size) => isShoeSize(size) || APPAREL_SIZES.includes(size))
}

/** Mở mục bảng size và đưa focus tới đó: bàn phím đi tiếp được từ bảng, trình duyệt tự cuộn. */
export function showSizeGuide(): void {
  const guide = document.getElementById(SIZE_GUIDE_ID)
  guide?.setAttribute('open', '')
  guide?.querySelector('summary')?.focus()
}
