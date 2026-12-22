/**
 * Đường dẫn quay lại sau khi đăng nhập, từ `?tiep=`. Chỉ nhận đường dẫn nội bộ: `//evil.com`
 * hay `https://…` sẽ đưa người dùng sang trang khác ngay sau khi họ vừa nhập mật khẩu (open
 * redirect), nên về trang chủ.
 */
export function safeNextPath(raw: string | null): string {
  if (raw === null || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) {
    return '/'
  }
  // Quay lại chính trang đăng nhập, đăng ký thì vô nghĩa
  if (/^\/(dang-nhap|dang-ky)(\/|\?|$)/.test(raw)) return '/'
  return raw
}
