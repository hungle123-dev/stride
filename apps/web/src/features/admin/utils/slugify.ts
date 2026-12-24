/** Gợi ý slug từ tên: bỏ dấu tiếng Việt, chữ thường, nối bằng gạch ngang (đúng luật slug của API). */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
