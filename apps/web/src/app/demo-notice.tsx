// WEB-26: bản trên VPS là demo công khai. Dải nằm trong luồng trang, không cố định trên màn hình,
// để không che nội dung; là vùng `complementary` có tên, nên trình đọc màn hình liệt kê được.
export function DemoNotice() {
  return (
    <aside
      aria-label="Bản demo"
      className="bg-amber-100 px-4 py-2 text-center text-xs text-amber-950 sm:text-sm"
    >
      <p>
        <strong>Bản demo:</strong> không giao hàng, thanh toán là giao dịch thử.
      </p>
    </aside>
  )
}
