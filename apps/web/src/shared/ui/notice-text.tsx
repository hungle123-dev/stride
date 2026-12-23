/** Kết quả của một thao tác: lưu xong, hay bị từ chối kèm lý do. */
export type Notice = { tone: 'success' | 'error'; text: string } | null

/**
 * Lỗi đọc ngay (`role="alert"`); thành công đọc khi rảnh (`aria-live`). Khi chưa có gì vẫn giữ
 * thẻ `aria-live` trong trang, vì trình đọc màn hình chỉ đọc vùng đã có sẵn lúc nội dung đổi.
 */
export function NoticeText({ notice, id }: { notice: Notice; id?: string }) {
  if (notice?.tone === 'error') {
    return (
      <p id={id} role="alert" className="text-sm text-red-700">
        {notice.text}
      </p>
    )
  }
  return (
    <p id={id} aria-live="polite" className="text-sm text-green-800">
      {notice?.text}
    </p>
  )
}
