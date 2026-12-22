import { expect, type Page } from '@playwright/test'

/** Điền form đăng nhập đang mở; trả URL trang được đưa về sau đó (`?tiep=`). */
export async function logIn(page: Page, account: { email: string; password: string }) {
  await page.getByLabel('Email').fill(account.email)
  await page.getByLabel('Mật khẩu').fill(account.password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).not.toHaveURL(/\/dang-nhap/)
  return page.url()
}

/** Tên radio của một size; size hết hàng tên "42 (hết hàng)", nên khớp cả hai mà không khớp "42.5". */
export const sizeName = (size: string) =>
  new RegExp(`^${size.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( |$)`)

export function sizeRadio(page: Page, size: string) {
  return page.getByRole('group', { name: 'Chọn size' }).getByRole('radio', { name: sizeName(size) })
}
