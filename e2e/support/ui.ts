import { expect, type Page } from '@playwright/test'

/** Điền form đăng nhập đang mở; trả URL trang được đưa về sau đó (`?tiep=`). */
export async function logIn(page: Page, account: { email: string; password: string }) {
  // Trang đăng nhập lúc thanh toán còn form tạo tài khoản, nên chọn ô trong form đăng nhập
  const form = page.getByRole('form', { name: 'Đăng nhập' })
  await form.getByLabel('Email').fill(account.email)
  await form.getByLabel('Mật khẩu').fill(account.password)
  await form.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).not.toHaveURL(/\/dang-nhap/)
  return page.url()
}

/** Tên radio của một size; size hết hàng tên "42 (hết hàng)", nên khớp cả hai mà không khớp "42.5". */
export const sizeName = (size: string) =>
  new RegExp(`^${size.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( |$)`)

export function sizeRadio(page: Page, size: string) {
  return page.getByRole('group', { name: 'Chọn size' }).getByRole('radio', { name: sizeName(size) })
}
