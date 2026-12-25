import { escapeHtml } from './escape-html.ts'

const CONTENT = {
  RESET_PASSWORD: {
    subject: 'Đặt lại mật khẩu Stride',
    reason: 'bạn (hoặc ai đó) vừa yêu cầu đặt lại mật khẩu Stride.',
    action: 'Đặt mật khẩu mới',
    validFor: '30 phút',
  },
  VERIFY_EMAIL: {
    subject: 'Xác minh email Stride',
    reason: 'hãy xác minh đây là email của bạn ở Stride.',
    action: 'Xác minh email',
    validFor: '24 giờ',
  },
}

export interface AccountEmail {
  purpose: keyof typeof CONTENT
  fullName: string
  link: string
}

export function renderAccountEmail({ purpose, fullName, link }: AccountEmail) {
  const { subject, reason, action, validFor } = CONTENT[purpose]
  const intro = `Chào ${fullName}, ${reason}`
  const outro = `Link dùng được một lần, trong ${validFor}. Nếu không phải bạn, hãy bỏ qua thư này.`
  return {
    subject,
    text: `${intro}\n\n${action}: ${link}\n\n${outro}`,
    html: `<p>${escapeHtml(intro)}</p><p><a href="${escapeHtml(link)}">${action}</a></p><p>${outro}</p>`,
  }
}
