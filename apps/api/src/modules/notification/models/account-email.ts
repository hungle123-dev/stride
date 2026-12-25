import type { EmailView } from './email-view.ts'

const CONTENT = {
  RESET_PASSWORD: {
    subject: 'Đặt lại mật khẩu Stride',
    heading: 'Đặt lại mật khẩu',
    reason: 'Bạn (hoặc ai đó) vừa yêu cầu đặt lại mật khẩu Stride.',
    action: 'Đặt mật khẩu mới',
    validFor: '30 phút',
  },
  VERIFY_EMAIL: {
    subject: 'Xác minh email Stride',
    heading: 'Xác minh email',
    reason: 'Hãy xác minh đây là email của bạn ở Stride.',
    action: 'Xác minh email',
    validFor: '24 giờ',
  },
}

export interface AccountEmail {
  purpose: keyof typeof CONTENT
  fullName: string
  link: string
}

export function accountEmail({ purpose, fullName, link }: AccountEmail): EmailView {
  const { subject, heading, reason, action, validFor } = CONTENT[purpose]
  return {
    subject,
    heading,
    greeting: `Chào ${fullName},`,
    paragraphs: [reason],
    button: { label: action, url: link },
    footnote: `Link dùng được một lần, trong ${validFor}. Nếu không phải bạn, hãy bỏ qua thư này.`,
  }
}
