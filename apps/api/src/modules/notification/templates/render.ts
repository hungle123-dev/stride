import { readFileSync } from 'node:fs'
import Handlebars from 'handlebars'
import type { EmailView } from '../models/email-view.ts'

/** Email gửi khách. Luôn có bản text, cho trình đọc mail không hiện HTML. */
export interface RenderedEmail {
  subject: string
  text: string
  html: string
}

// Handlebars tự escape mọi `{{…}}`: tên, địa chỉ, lý do do người dùng nhập không chèn được thẻ
const toHtml = Handlebars.compile<EmailView>(
  readFileSync(new URL('email.hbs', import.meta.url), 'utf8'),
)

/** Hai bản text và HTML cùng đọc một `view`, nên không bao giờ nói khác nhau. */
export function renderEmail(view: EmailView): RenderedEmail {
  return { subject: view.subject, text: toText(view), html: toHtml(view) }
}

function toText({ greeting, paragraphs, order, button, footnote }: EmailView): string {
  const summary = order
    ? [
        `Đơn ${order.code}`,
        ...order.items.map(
          (item) => `- ${item.name} (${item.detail}) × ${item.quantity}: ${item.total}`,
        ),
        '',
        ...order.totals.map(({ label, value }) => `${label}: ${value}`),
        '',
        `Giao tới: ${order.address.join('\n')}`,
        '',
      ]
    : []
  return [
    greeting,
    '',
    ...paragraphs,
    '',
    ...summary,
    `${button.label}: ${button.url}`,
    ...(footnote ? ['', footnote] : []),
    '',
    'Stride',
  ].join('\n')
}
