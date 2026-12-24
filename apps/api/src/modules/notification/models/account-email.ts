import { escapeHtml } from './escape-html.ts'

export function renderPasswordResetEmail({ fullName, link }: { fullName: string; link: string }) {
  const intro = `Chào ${fullName}, bạn (hoặc ai đó) vừa yêu cầu đặt lại mật khẩu Stride.`
  const outro = 'Link dùng được một lần, trong 30 phút. Nếu không phải bạn, hãy bỏ qua thư này.'
  return {
    subject: 'Đặt lại mật khẩu Stride',
    text: `${intro}\n\nĐặt mật khẩu mới: ${link}\n\n${outro}`,
    html: `<p>${escapeHtml(intro)}</p><p><a href="${escapeHtml(link)}">Đặt mật khẩu mới</a></p><p>${outro}</p>`,
  }
}
