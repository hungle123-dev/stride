/** Liên kết đầu trang, chỉ hiện khi nhận focus: người dùng bàn phím bỏ qua menu để tới `#main`. */
export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:bg-white focus:p-2"
    >
      Bỏ qua tới nội dung chính
    </a>
  )
}
