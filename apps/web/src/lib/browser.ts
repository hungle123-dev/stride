/**
 * Rời ứng dụng sang trang ngoài (cổng thanh toán). Bọc trong một object để test thay được, vì
 * jsdom không cài `location.assign`.
 */
export const browser = {
  assign(url: string): void {
    window.location.assign(url)
  },
  reload(): void {
    window.location.reload()
  },
}
