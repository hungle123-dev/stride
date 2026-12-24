// Những điều cửa hàng cam kết theo luật nghiệp vụ, ở dải tiện ích trên cùng mọi trang khách.
// Không ghi mức miễn phí giao hàng: con số nằm trong cấu hình API (BR-07), web không chép lại.
const PROMISES = [
  'Thanh toán khi nhận hàng (COD)',
  'Trả online qua VNPay',
  'Huỷ đơn miễn phí khi đơn còn chờ xác nhận',
]

export function PromoBar() {
  return (
    <ul
      aria-label="Cam kết của Stride"
      className="hidden min-w-0 gap-x-3 truncate text-neutral-600 md:flex"
    >
      {PROMISES.map((text, index) => (
        <li key={text} className="flex gap-x-3">
          {index > 0 && <span aria-hidden="true">·</span>}
          {text}
        </li>
      ))}
    </ul>
  )
}
