import { expect, test, type APIRequestContext } from '@playwright/test'
import { prepareCustomer, stockOneSize } from '../support/api.ts'
import { CUSTOMER, MAILPIT_URL } from '../support/config.ts'
import { logIn } from '../support/ui.ts'
import { answerAsVnpay, isVnpayPage } from '../support/vnpay.ts'

// Hành trình 4 của docs/07-test-plan.md mục 4.5. Trang VNPay do test đóng vai: kiểm URL
// thanh toán, gửi IPN đã ký như VNPay, rồi đưa khách về Stride như VNPay làm.
test('E2E-4 (FR-PAY-01, FR-PAY-02, FR-PAY-03, FR-NTF-02): khách trả online qua VNPay, đơn thành "Đã thanh toán" và có hai email', async ({
  page,
  request,
}) => {
  const stocked = await stockOneSize(request, 5)
  await prepareCustomer(request, [stocked.skuId])
  let code = ''
  await page.route(isVnpayPage, async (route) => {
    code = await answerAsVnpay(route, request)
  })

  await page.goto('/thanh-toan')
  await logIn(page, CUSTOMER)
  await page.getByRole('radio', { name: 'Thanh toán online qua VNPay' }).check()
  await page.getByRole('button', { name: 'Đặt hàng' }).click()

  // Về trang chi tiết đơn với tham số vnp_* trên URL; trạng thái lấy từ API, không từ URL (BR-15)
  await expect(page).toHaveURL(/\/tai-khoan\/don-hang\/STR-.+\?.*vnp_TxnRef=/)
  await expect(page.getByRole('heading', { name: `Đơn ${code}` })).toBeVisible()
  await expect(page.getByText('Đã thanh toán')).toBeVisible()

  await expect
    .poll(() => subjectsFor(request, code), { timeout: 20_000 })
    .toEqual([`Stride đã nhận thanh toán đơn ${code}`, `Stride đã nhận đơn ${code}`].toSorted())
})

/** Tiêu đề các email Mailpit đã nhận cho đơn `code`, xếp theo chữ cái. */
async function subjectsFor(request: APIRequestContext, code: string): Promise<string[]> {
  const response = await request.get(`${MAILPIT_URL}/api/v1/messages`)
  const { messages } = (await response.json()) as { messages: { Subject: string }[] }
  return messages
    .map((message) => message.Subject)
    .filter((subject) => subject.includes(code))
    .toSorted()
}
