// Trình duyệt chặn lưu trữ thì `localStorage` ném lỗi ngay khi chạm tới: giữ tạm trong bộ nhớ
// để trang vẫn chạy, chỉ mất dữ liệu khi tải lại.
const memory = new Map<string, string>()

export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return memory.get(key) ?? null
  }
}

/** `null` là xoá. */
export function writeStored(key: string, value: string | null): void {
  if (value === null) memory.delete(key)
  else memory.set(key, value)
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Đã giữ trong bộ nhớ ở trên
  }
}
