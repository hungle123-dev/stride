import { useState } from 'react'

/**
 * Gửi kèm phiên bản của bản mà form đang hiện. Giữ từ lúc mở form, không lấy theo lần tải lại
 * nền: ô nhập còn giá trị cũ thì phải gửi phiên bản cũ, để server từ chối thay vì đè sửa của
 * người khác. Tạo mới (chưa có phiên bản) thì không gửi.
 */
export function useVersionedSave<T extends { version?: number }>(
  initial: number | undefined,
  onSave: (input: T) => Promise<unknown>,
) {
  const [version, setVersion] = useState(initial)
  return async (input: T) => {
    await onSave(version === undefined ? input : { ...input, version })
    // Mỗi lần lưu được, server tăng đúng một
    setVersion((current) => (current === undefined ? current : current + 1))
  }
}
