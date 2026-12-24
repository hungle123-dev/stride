/** Liên kết đầu trang, chỉ hiện khi nhận focus: người dùng bàn phím bỏ qua menu để tới `#main`. */
export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
    >
      Bỏ qua tới nội dung chính
    </a>
  )
}
