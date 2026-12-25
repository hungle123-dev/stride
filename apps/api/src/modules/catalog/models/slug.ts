/** "Giày chạy bộ" → "giay-chay-bo", để làm đường dẫn từ tên tiếng Việt. */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 107)
    .replace(/^-+|-+$/g, '')
}
