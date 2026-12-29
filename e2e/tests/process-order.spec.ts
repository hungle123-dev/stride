import { expect, test } from '@playwright/test'
import { placeOrder, stockOneSize } from '../support/api.ts'
import { ADMIN } from '../support/config.ts'
import { logIn } from '../support/ui.ts'

// Hành trình 2 của docs/07-test-plan.md mục 4.5. Đơn đặt qua API: hành trình 1 đã bấm phần đó
test('E2E-2 (FR-ADM-05, FR-ADM-06, BR-12): nhân viên xác nhận, giao rồi hoàn tất một đơn mới', async ({
  page,
  request,
}) => {
  const { skuId } = await stockOneSize(request, 5)
  const code = await placeOrder(request, skuId)

  await page.goto('/admin/don-hang')
  await expect(page).toHaveURL(/\/dang-nhap/)
  await logIn(page, ADMIN)
  await expect(page.getByRole('heading', { name: 'Đơn hàng' })).toBeVisible()
  // Mới nhất trước: đơn vừa đặt ở hàng đầu (hàng 0 là tiêu đề)
  await expect(page.getByRole('row').nth(1).getByRole('link')).toHaveText(code)
  await page.getByRole('link', { name: code }).click()

  const steps = [
    ['Xác nhận đơn', 'Đã xác nhận'],
    ['Giao cho vận chuyển', 'Đang giao'],
    ['Đã giao xong', 'Đã giao'],
  ] as const
  for (const [button, status] of steps) {
    await page.getByRole('button', { name: button }).click()
    if (status === 'Đang giao') {
      await page.getByLabel('Hãng vận chuyển').selectOption('GHN')
      await page.getByLabel('Mã vận đơn').fill('GHN123456')
      await page.getByRole('button', { name: 'Xác nhận giao' }).click()
    }
    // Giao xong không hoàn tác được nên trang hỏi lại
    if (status === 'Đã giao') {
      await page.getByRole('dialog').getByRole('button', { name: button }).click()
    }
    await expect(page.getByText(`Đã chuyển sang "${status}".`)).toBeVisible()
  }
  await expect(page.getByText(/Đã thu tiền/)).toBeVisible()
  await expect(page.getByText(/không còn thao tác nào/)).toBeVisible()
  await expect(
    page.getByRole('list', { name: 'Lịch sử trạng thái' }).getByRole('listitem'),
  ).toHaveCount(4)
})
