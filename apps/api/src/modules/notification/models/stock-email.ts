import type { EmailView } from './email-view.ts'

export interface StockEmail {
  fullName: string
  productName: string
  colorwayName: string
  size: string
  link: string
}

export function stockEmail({
  fullName,
  productName,
  colorwayName,
  size,
  link,
}: StockEmail): EmailView {
  const item = `${productName} (${colorwayName}${size === 'ONE_SIZE' ? '' : `, size ${size}`})`
  return {
    subject: `Có hàng lại: ${productName}`,
    heading: 'Size bạn chờ đã có hàng',
    greeting: `Chào ${fullName},`,
    paragraphs: [`${item} vừa có hàng trở lại.`],
    button: { label: 'Xem sản phẩm', url: link },
    footnote: 'Email này chỉ gửi một lần. Số lượng có hạn và không được giữ sẵn cho bạn.',
  }
}
