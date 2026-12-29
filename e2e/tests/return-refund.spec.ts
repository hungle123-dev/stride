import { expect, test } from '@playwright/test'
import { deliverOrder, placeOrder, stockOneSize } from '../support/api.ts'
import { ADMIN, CUSTOMER } from '../support/config.ts'
import { logIn } from '../support/ui.ts'

test('E2E-6 (FR-RET-01, FR-RET-02): khách xin trả đơn đã giao, nhân viên nhận hàng rồi hoàn tiền', async ({
  page,
  browser,
  request,
}) => {
  const { skuId } = await stockOneSize(request, 5)
  const code = await placeOrder(request, skuId)
  await deliverOrder(request, code)
  const orderPath = `/tai-khoan/don-hang/${code}`

  await page.goto(orderPath)
  await logIn(page, CUSTOMER)
  await page.getByRole('button', { name: 'Yêu cầu trả hàng' }).click()
  await page.getByLabel(/^Số lượng trả/).selectOption('1')
  await page.getByLabel('Lý do').fill('Chật quá')
  await page.getByLabel('Ngân hàng').fill('Vietcombank')
  await page.getByLabel('Số tài khoản').fill('0011001234567')
  await page.getByLabel('Chủ tài khoản').fill('TRAN THI LAN')
  await page.getByRole('button', { name: 'Gửi yêu cầu' }).click()
  const requests = page.getByRole('list', { name: 'Yêu cầu trả hàng' })
  await expect(requests).toContainText('Chờ duyệt')

  const staff = await browser.newPage()
  await staff.goto('/admin/doi-tra')
  await logIn(staff, ADMIN)
  const act = (name: string) => staff.getByRole('button', { name: `${name}: đơn ${code}` }).click()
  await act('Chấp nhận')
  await act('Đã nhận hàng')
  await staff.getByRole('button', { name: 'Xác nhận đã nhận' }).click()
  await act('Đã hoàn tiền')
  await staff.getByRole('dialog').getByRole('button', { name: 'Đã hoàn tiền' }).click()
  await expect(staff.getByRole('row').filter({ hasText: code })).toContainText('Đã hoàn tiền')
  await staff.close()

  await page.reload()
  await expect(requests).toContainText('Đã hoàn tiền')
})
