import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/actions/button.tsx'
import { Card } from '@/components/display/card.tsx'
import { Disclosure } from '@/components/display/disclosure.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { resendVerification } from '../api/auth-api.ts'
import { ChangeEmailForm } from './change-email-form.tsx'

/** Lời nhắc cho tài khoản chưa xác minh email; vẫn mua hàng được (FR-AUTH-12). */
export function VerifyEmailNotice({ email }: { email: string }) {
  const resend = useMutation({ mutationFn: resendVerification })
  let notice: Notice = null
  if (resend.isSuccess) notice = { tone: 'success', text: 'Đã gửi. Hãy xem hộp thư.' }
  if (resend.isError) notice = { tone: 'error', text: 'Chưa gửi được. Hãy thử lại sau ít phút.' }
  return (
    <Card>
      <h2 className="text-lg font-semibold">Xác minh email</h2>
      <p className="my-2 text-sm">Mở liên kết trong email gửi tới {email} để xác minh.</p>
      {!resend.isSuccess && (
        <Button variant="secondary" disabled={resend.isPending} onClick={() => resend.mutate()}>
          Gửi lại email
        </Button>
      )}
      <NoticeText notice={notice} />
      <div className="mt-4">
        <Disclosure title="Gõ nhầm email?" open={false}>
          <ChangeEmailForm />
        </Disclosure>
      </div>
    </Card>
  )
}
