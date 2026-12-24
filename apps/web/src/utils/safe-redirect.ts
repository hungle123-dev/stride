// Tên miền giả chỉ để phân giải đường dẫn như trình duyệt sẽ làm
const BASE = 'https://stride.invalid'

/**
 * Đường dẫn quay lại sau khi đăng nhập, từ `?tiep=`. Chỉ nhận đường dẫn nội bộ: `//evil.com`
 * hay `https://…` sẽ đưa người dùng sang trang khác ngay sau khi họ vừa nhập mật khẩu (open
 * redirect), nên về trang chủ. Phân giải bằng `URL` vì trình duyệt bỏ qua tab, xuống dòng và
 * coi `\` như `/`, so chuỗi đầu không bắt hết được.
 */
export function safeNextPath(raw: string | null): string {
  if (raw === null || !raw.startsWith('/')) return '/'
  const url = new URL(raw, BASE)
  // `/..//x` cùng tên miền nhưng phân giải ra `//x`, mà `//x` lại là tên miền khác
  if (url.origin !== BASE || url.pathname.startsWith('//')) return '/'
  // Quay lại chính trang đăng nhập, đăng ký thì vô nghĩa
  if (/^\/(dang-nhap|dang-ky)(\/|$)/.test(url.pathname)) return '/'
  return `${url.pathname}${url.search}${url.hash}`
}
