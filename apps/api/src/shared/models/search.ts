/** FR-CAT-06: từ khoá dài 2–100 ký tự, tính sau khi bỏ khoảng trắng thừa. */
export const SEARCH_MIN_LENGTH = 2
export const SEARCH_MAX_LENGTH = 100

/** Bỏ khoảng trắng đầu cuối và gộp khoảng trắng liên tiếp, để "  giay   chay " khớp "giày chạy". */
export function normalizeSearchTerm(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ')
}

/**
 * Thoát ký tự đặc biệt của LIKE để từ khoá được so đúng nguyên văn:
 * khách gõ "50%" không được thành "50 rồi gì cũng được".
 */
export function escapeLikePattern(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`)
}
