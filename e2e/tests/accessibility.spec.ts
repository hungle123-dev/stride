import { expect, test, type Locator, type Page } from '@playwright/test'
import { prepareCustomer, stockOneSize } from '../support/api.ts'
import { CUSTOMER } from '../support/config.ts'
import { logIn } from '../support/ui.ts'

// Bấm Tab tới khi `target` nhận focus. Không dùng focus() hay click: thứ cần chứng minh là tới
// được bằng bàn phím, theo đúng thứ tự Tab của trang
async function tabTo(page: Page, target: Locator, limit = 300): Promise<void> {
  await target.waitFor()
  for (let step = 0; step < limit; step += 1) {
    await page.keyboard.press('Tab')
    if (await target.evaluate((element) => element === document.activeElement)) return
  }
  throw new Error(`Bấm Tab ${limit} lần vẫn chưa tới ${target.toString()}`)
}

// Nhóm radio chưa chọn gì thì Tab dừng ở radio bật đầu tiên; Space chọn nó
async function pickSizeByKeyboard(page: Page): Promise<void> {
  const first = page
    .getByRole('group', { name: 'Chọn size' })
    .getByRole('radio', { disabled: false })
  await tabTo(page, first.first())
  await page.keyboard.press('Space')
  await expect(first.first()).toBeChecked()
}

test('NFR-06: mua hàng từ trang chủ tới đặt hàng chỉ bằng bàn phím', async ({ page, request }) => {
  await prepareCustomer(request)

  await page.goto('/')
  const men = page.getByRole('region', { name: 'Mua cho ai?' }).getByRole('link', { name: 'Nam' })
  await tabTo(page, men)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/gender=MEN/)

  await tabTo(page, page.getByRole('article').first().getByRole('link'))
  await page.keyboard.press('Enter')
  await pickSizeByKeyboard(page)
  await tabTo(page, page.getByRole('button', { name: 'Thêm vào giỏ' }))
  await page.keyboard.press('Enter')
  // Chưa đăng nhập: vào giỏ tạm (WEB-12); tới bước thanh toán mới đăng nhập (FR-CART-07)
  // Bấm bằng bàn phím thì focus sang thẳng thông báo, không phải Tab ngược về góc màn hình (UX-02)
  await expect(page.getByRole('link', { name: 'Xem giỏ hàng' })).toBeFocused()
  await page.keyboard.press('Enter')

  await expect(page).toHaveURL(/\/gio-hang/)
  const summary = page.getByRole('complementary', { name: 'Tóm tắt đơn' })
  await tabTo(page, summary.getByRole('link', { name: 'Thanh toán' }))
  await page.keyboard.press('Enter')

  await expect(page).toHaveURL(/\/dang-nhap/)
  await tabTo(page, page.getByLabel('Email'))
  await page.keyboard.type(CUSTOMER.email)
  await tabTo(page, page.getByLabel('Mật khẩu'))
  await page.keyboard.type(CUSTOMER.password)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/thanh-toan/)

  // Địa chỉ có sẵn được chọn trước (prepareCustomer), nên chỉ còn nút đặt hàng
  await tabTo(page, page.getByRole('button', { name: 'Đặt hàng' }))
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Cảm ơn, đơn đã đặt' })).toBeVisible()
})

test.describe('ở màn hình 360 px', () => {
  test.use({ viewport: { width: 360, height: 740 } })

  test('NFR-06: trang chủ, danh sách, chi tiết, giỏ, thanh toán không cuộn ngang', async ({
    page,
    request,
  }) => {
    const stocked = await stockOneSize(request, 5)
    await prepareCustomer(request, [stocked.skuId])
    await page.goto('/dang-nhap')
    await logIn(page, CUSTOMER)

    const paths = ['/', '/san-pham', `/san-pham/${stocked.slug}`, '/gio-hang', '/thanh-toan']
    for (const path of paths) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // Đo sau khi dữ liệu đã về: bảng, thẻ sản phẩm mới là thứ dễ làm trang rộng ra
      await page.waitForLoadState('networkidle')
      const width = await page.evaluate(() => document.documentElement.scrollWidth)
      expect(width, `${path} rộng ${width} px`).toBeLessThanOrEqual(360)
    }
  })
})
