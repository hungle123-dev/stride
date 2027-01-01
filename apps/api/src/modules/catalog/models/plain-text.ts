/** Chữ thường, bỏ dấu, giống `unaccent(lower(…))` của cột `search_text`. */
export const plain = (text: string): string =>
  text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd')
