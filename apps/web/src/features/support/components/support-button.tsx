import { useState } from 'react'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { TextButton } from '@/components/actions/text-button.tsx'
import { Sheet } from '@/components/overlays/sheet.tsx'

const EMAIL = 'hotro@stride.huzgle.me'

// Chỉ viết điều cửa hàng đang làm thật (UI-31). Phí giao (BR-07) và hạn thanh toán (BR-14)
// là cấu hình của API: đổi cấu hình thì sửa cả ở đây.
const SECTIONS = [
  ['Giao tiêu chuẩn', 'Miễn phí · 2–4 ngày.'],
  ['Giao nhanh', '40.000₫ · 1–2 ngày.'],
  ['Thanh toán', 'Khi nhận hàng hoặc qua VNPay. Đơn VNPay chưa trả sau 15 phút sẽ tự huỷ.'],
  ['Huỷ đơn', 'Tự huỷ được khi đơn còn chờ xác nhận. Đơn đã trả qua VNPay được hoàn tiền.'],
  [
    'Trả hàng',
    'Trong 30 ngày từ lúc nhận: mở đơn ở “Đơn hàng”, bấm “Yêu cầu trả hàng”. Phí giao không được hoàn.',
  ],
  [
    'Thông tin của bạn',
    'Chúng tôi lưu thông tin tài khoản và đơn hàng, thiết bị và địa chỉ IP khi đăng nhập. VNPay xử lý thanh toán, Resend gửi email. Muốn sửa hoặc xoá dữ liệu, hãy gửi email.',
  ],
] as const

interface SupportButtonProps {
  label: string
  tone: 'inverse' | 'underline'
  className?: string
}

/** Nút mở bảng "Giao hàng và đổi trả" (footer và trang chi tiết). */
export function SupportButton({ label, ...look }: SupportButtonProps) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <>
      <TextButton {...look} onClick={() => setOpen(true)}>
        {label}
      </TextButton>
      {open && (
        <Sheet
          title="Giao hàng và trả hàng"
          onClose={close}
          footer={
            <ButtonLink to="/tai-khoan/don-hang" size="block" onClick={close}>
              Xem đơn mua
            </ButtonLink>
          }
        >
          <div className="space-y-5 py-5 text-sm text-neutral-700">
            {SECTIONS.map(([title, body]) => (
              <section key={title}>
                <h3 className="mb-1 font-bold text-ink">{title}</h3>
                <p>{body}</p>
              </section>
            ))}
            <p>
              Liên hệ:{' '}
              <a href={`mailto:${EMAIL}`} className="font-medium underline">
                {EMAIL}
              </a>
            </p>
          </div>
        </Sheet>
      )}
    </>
  )
}
