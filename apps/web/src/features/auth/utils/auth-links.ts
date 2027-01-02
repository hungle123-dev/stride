/** Trang đang xem: chuỗi đường dẫn, hoặc `location` của React Router (giữ cả query string). */
type Back = string | { pathname: string; search: string }

/** Trang đăng nhập (WEB-05); xong thì quay lại `back` qua `?tiep=` (chỉ nhận đường dẫn nội bộ). */
export function loginPath(back: Back): string {
  return `/dang-nhap${backParam(back)}`
}

export function registerPath(back: Back): string {
  return `/dang-ky${backParam(back)}`
}

function backParam(back: Back): string {
  const path = typeof back === 'string' ? back : `${back.pathname}${back.search}`
  return `?tiep=${encodeURIComponent(path)}`
}

/** FR-AUTH-17: trang tài khoản, mở sẵn phần bật xác thực hai lớp. */
export const TWO_FACTOR_SETUP_PATH = '/tai-khoan#hai-lop'
