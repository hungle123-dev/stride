import { expect, test } from '@playwright/test'
import { placeOrder, stockOneSize } from '../support/api.ts'
import { CUSTOMER } from '../support/config.ts'
import { logIn, sizeRadio } from '../support/ui.ts'

// Hành trình 3 của docs/07-test-plan.md mục 4.5. Size chỉ còn 1 đôi, nên đặt xong là hết hàng
// và chỉ việc huỷ đơn (trả kho, BR-09) mới làm nó có hàng lại
test('E2E-3 (FR-ORD-10, BR-09): khách huỷ đơn chờ xác nhận và size đó có hàng lại', async ({
  page,
  request,
}) => {
  const stocked = await stockOneSize(request, 1)
  const code = await placeOrder(request, stocked.skuId)
  const productPath = `/san-pham/${stocked.slug}?mau=${encodeURIComponent(stocked.styleCode)}`
  const size = sizeRadio(page, stocked.size)

  await page.goto(productPath)
  await expect(size).toBeDisabled()

  await page.goto(`/tai-khoan/don-hang/${code}`)
  await logIn(page, CUSTOMER)
  await expect(page.getByRole('heading', { name: `Đơn ${code}` })).toBeVisible()
  await page.getByRole('button', { name: 'Huỷ đơn' }).click()
  await page.getByLabel('Lý do (không bắt buộc)').fill('Đặt nhầm size')
  await page.getByRole('button', { name: 'Xác nhận huỷ' }).click()
  await expect(page.getByRole('list', { name: 'Lịch sử trạng thái' })).toContainText('Đã huỷ')
  await expect(page.getByRole('button', { name: 'Huỷ đơn' })).toBeHidden()

  await page.goto(productPath)
  await expect(size).toBeEnabled()
})
