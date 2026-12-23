// Thanh mỏng trên cùng mọi trang khách: nhắc những điều cửa hàng cam kết theo luật nghiệp vụ.
// Không ghi mức miễn phí giao hàng: con số nằm trong cấu hình API (BR-07), web không chép lại.
const PROMISES = ['Thanh toán khi nhận hàng (COD)', 'Huỷ đơn miễn phí khi đơn còn chờ xác nhận']

export function PromoBar() {
  return (
    <div className="bg-neutral-100 px-4 py-2 text-center text-xs text-neutral-700 sm:text-sm">
      <ul aria-label="Cam kết của Stride" className="flex flex-wrap justify-center gap-x-6 gap-y-1">
        {PROMISES.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </div>
  )
}
