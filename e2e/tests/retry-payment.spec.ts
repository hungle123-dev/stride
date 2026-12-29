import { expect, test } from '@playwright/test'
import { prepareCustomer, stockOneSize } from '../support/api.ts'
import { CUSTOMER } from '../support/config.ts'
import { logIn } from '../support/ui.ts'
import { answerAsVnpay, isVnpayPage } from '../support/vnpay.ts'

test('E2E-5 (FR-PAY-05): lần trả đầu bị huỷ ở VNPay, khách bấm "Thanh toán lại" và trả được', async ({
  page,
  request,
}) => {
  const stocked = await stockOneSize(request, 5)
  await prepareCustomer(request, [stocked.skuId])
  let attempts = 0
  await page.route(isVnpayPage, async (route) => {
    attempts += 1
    await answerAsVnpay(route, request, attempts === 1 ? 'cancelled' : 'paid')
  })

  await page.goto('/thanh-toan')
  await logIn(page, CUSTOMER)
  await page.getByRole('radio', { name: 'Thanh toán online qua VNPay' }).check()
  await page.getByRole('button', { name: 'Đặt hàng' }).click()
  await expect(page.getByText('VNPay báo thanh toán chưa thành công.')).toBeVisible()

  await page.getByRole('button', { name: 'Thanh toán lại' }).click()

  await expect(page.getByText('Đã thanh toán')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Thanh toán lại' })).toBeHidden()
  expect(attempts).toBe(2)
})
