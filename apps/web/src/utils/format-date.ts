// Giờ Việt Nam cố định: mã đơn và ngày đặt đều theo UTC+7 (FR-ORD-06), dù máy khách ở đâu
const DATE_TIME = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Ho_Chi_Minh',
})

/** "2026-12-22T08:00:00.000Z" → "15:00 22/12/2026". */
export function formatDateTime(iso: string): string {
  return DATE_TIME.format(new Date(iso))
}

const LONG_DATE = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'long',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Asia/Ho_Chi_Minh',
})

/** "Thứ Năm, 24/12/2026", theo ngày Việt Nam. Hai mốc cùng chuỗi là cùng một ngày. */
export function formatLongDate(time: string | number): string {
  return LONG_DATE.format(new Date(time))
}
