import { createTransport } from 'nodemailer'
import { config } from '../../../config.ts'

export interface MailMessage {
  to: string
  subject: string
  text: string
  html: string
  /** Dạng `<id@domain>`; cùng một sự kiện thì cùng Message-ID. */
  messageId: string
}

// SMTP treo thì job phải lỗi sớm để hàng đợi thử lại, thay vì giữ lượt xử lý tới 2 phút
// (mặc định của nodemailer).
function createSmtp() {
  return createTransport(
    {
      url: config.SMTP_URL,
      // Giữ kết nối giữa các thư: bắt tay TLS và đăng nhập tốn hơn chính việc gửi
      pool: true,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 30_000,
    },
    { from: config.MAIL_FROM },
  )
}

let smtp: ReturnType<typeof createSmtp> | undefined

/** Gửi một email qua `SMTP_URL` (Mailpit ở máy dev). Chỉ worker gửi email (ADR-0011). */
export async function sendMail(message: MailMessage): Promise<void> {
  smtp ??= createSmtp()
  await smtp.sendMail(message)
}

export function closeMailer(): void {
  smtp?.close()
  smtp = undefined
}
