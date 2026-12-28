// Người Việt gõ 500.000 cho năm trăm nghìn; ô `type="number"` lại đọc thành 500 (dấu chấm thập phân)
const GROUPED = /^(\d+|\d{1,3}([.,\s]\d{3})+)$/

/**
 * Số nguyên không âm người dùng gõ, cho phép tách nhóm nghìn. Không đọc được thì trả -1: mọi ô
 * số đều từ chối số âm, nên lỗi hiện đúng ô thay vì lặng lẽ lưu một số khác.
 */
export function parseInteger(text: string): number {
  const trimmed = text.trim()
  return GROUPED.test(trimmed) ? Number(trimmed.replace(/\D/g, '')) : -1
}
