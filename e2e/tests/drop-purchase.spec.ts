import { expect, test } from '@playwright/test'
import { openDrop, prepareCustomer, stockOneSize } from '../support/api.ts'
import { CUSTOMER } from '../support/config.ts'
import { logIn, sizeRadio } from '../support/ui.ts'
import { answerAsVnpay, isVnpayPage } from '../support/vnpay.ts'

test('E2E-7 (FR-DROP-03, FR-DROP-04): khách chờ đếm ngược, mua ngay ở đợt mở bán và trả qua VNPay', async ({
  page,
  request,
}) => {
  // Sản phẩm cuối danh sách: các hành trình khác mua sản phẩm đầu
  const stocked = await stockOneSize(request, 3, -1)
  await prepareCustomer(request)
  const closeDrop = await openDrop(request, stocked.colorwayId, 8_000)
  await page.route(isVnpayPage, async (route) => {
    await answerAsVnpay(route, request)
  })

  try {
    await page.goto('/dang-nhap')
    await logIn(page, CUSTOMER)
    await page.goto(`/san-pham/${stocked.slug}?mau=${encodeURIComponent(stocked.styleCode)}`)
    await expect(page.getByRole('timer')).toContainText('Mở bán sau')

    await sizeRadio(page, stocked.size).check()
    await page.getByRole('button', { name: 'Mua ngay' }).click()

    await expect(page).toHaveURL(/\/tai-khoan\/don-hang\/STR-.+vnp_TxnRef=/)
    await expect(page.getByText('Đã thanh toán')).toBeVisible()
  } finally {
    await closeDrop()
  }
})
