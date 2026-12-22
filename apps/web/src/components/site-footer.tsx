// Tính một lần khi tải trang; render thuần, không đọc đồng hồ (react/purity).
const YEAR = new Date().getFullYear()

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-neutral-200 bg-neutral-50">
      <div className="mx-auto max-w-7xl px-4 py-8 text-sm text-neutral-600">
        © {YEAR} Stride · Đồ thể thao chính hãng · Thanh toán khi nhận hàng
      </div>
    </footer>
  )
}
