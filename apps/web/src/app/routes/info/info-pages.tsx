import type { ReactNode } from 'react'

// Chỉ viết điều cửa hàng đang làm thật (UI-31). Phí giao (BR-07) và hạn thanh toán (BR-14)
// là cấu hình của API: đổi cấu hình thì sửa cả ở đây.
const EMAIL = 'hotro@stride.huzgle.me'

const mail = (
  <a href={`mailto:${EMAIL}`} className="font-medium underline">
    {EMAIL}
  </a>
)

interface Section {
  title: string
  body: ReactNode
}

function InfoPage({ title, sections }: { title: string; sections: Section[] }) {
  return (
    <article className="mx-auto max-w-160 space-y-6 py-8 lg:py-16">
      <title>{`${title} | Stride`}</title>
      <h1 className="text-3xl font-semibold tracking-tight lg:text-4xl">{title}</h1>
      {sections.map((section) => (
        <section key={section.title} className="space-y-2">
          <h2 className="text-lg font-bold">{section.title}</h2>
          <p className="text-neutral-700">{section.body}</p>
        </section>
      ))}
    </article>
  )
}

export function ShippingPage() {
  return (
    <InfoPage
      title="Giao hàng và thanh toán"
      sections={[
        { title: 'Giao tiêu chuẩn', body: 'Miễn phí, nhận hàng sau 2–4 ngày.' },
        { title: 'Giao nhanh', body: 'Phí 40.000₫, nhận hàng sau 1–2 ngày.' },
        {
          title: 'Thanh toán',
          body: 'Trả tiền khi nhận hàng, hoặc trả trước qua VNPay. Đơn trả qua VNPay chưa thanh toán sau 15 phút sẽ tự huỷ.',
        },
        {
          title: 'Huỷ đơn',
          body: 'Bạn tự huỷ được trong trang đơn hàng khi đơn còn chờ xác nhận. Đơn đã trả qua VNPay mà huỷ sẽ được hoàn tiền.',
        },
      ]}
    />
  )
}

export function ReturnsPage() {
  return (
    <InfoPage
      title="Đổi trả"
      sections={[
        {
          title: 'Cách yêu cầu',
          body: <>Gửi email tới {mail}, ghi mã đơn, món muốn đổi trả và lý do.</>,
        },
        { title: 'Sau đó', body: 'Chúng tôi trả lời qua email và hướng dẫn bước tiếp theo.' },
      ]}
    />
  )
}

export function PrivacyPage() {
  return (
    <InfoPage
      title="Bảo mật thông tin"
      sections={[
        {
          title: 'Chúng tôi lưu gì',
          body: 'Email, họ tên, địa chỉ và số điện thoại nhận hàng, đơn hàng, đánh giá, sản phẩm yêu thích. Mật khẩu chỉ lưu dưới dạng băm. Mỗi lần đăng nhập lưu loại trình duyệt và địa chỉ IP để bạn xem thiết bị trong tài khoản.',
        },
        {
          title: 'Cookie',
          body: 'Một cookie để giữ đăng nhập. Giỏ hàng khi chưa đăng nhập nằm trên máy của bạn.',
        },
        {
          title: 'Bên thứ ba',
          body: 'VNPay xử lý thanh toán trực tuyến; chúng tôi không nhận số thẻ. Email được gửi qua Resend.',
        },
        {
          title: 'Sửa hoặc xoá dữ liệu',
          body: <>Gửi yêu cầu tới {mail}.</>,
        },
      ]}
    />
  )
}

export function ContactPage() {
  return (
    <InfoPage
      title="Liên hệ"
      sections={[
        { title: 'Email', body: <>{mail}</> },
        { title: 'Khi hỏi về đơn hàng', body: 'Ghi kèm mã đơn để chúng tôi tra nhanh hơn.' },
      ]}
    />
  )
}
