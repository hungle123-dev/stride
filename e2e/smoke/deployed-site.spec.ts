import { expect, test, type Page } from '@playwright/test'
import { logIn } from '../support/ui.ts'

// Dữ liệu ở đây là dữ liệu thật: hành trình chỉ đọc. Mọi request ghi tới API, trừ đăng nhập và
// đăng xuất và xem trước giá giỏ tạm (POST nhưng chỉ đọc), bị chặn trước khi rời trình duyệt và
// làm test đỏ, nên một thay đổi giao diện vô tình gọi API ghi (đặt hàng, gộp giỏ) không chạm
// được database của cửa hàng.
const ALLOWED_WRITES = /\/api\/v1\/(?:auth\/(?:login|logout|refresh)|cart\/preview)$/
let blockedWrites: string[] = []

test.beforeEach(async ({ page }) => {
  blockedWrites = []
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.method() === 'GET' || ALLOWED_WRITES.test(path)) return route.fallback()
    blockedWrites.push(`${request.method()} ${path}`)
    return route.abort('blockedbyclient')
  })
})

test.afterEach(() => {
  expect(blockedWrites, 'request ghi bị chặn').toEqual([])
})

test('SMOKE-1 (FR-CAT-03, FR-CAT-07): khách lọc giày chạy nam, xem chi tiết, thêm vào giỏ tạm', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Hàng nam' }).click()
  await expect(page).toHaveURL(/gender=MEN/)
  // Checkbox lọc lấy trạng thái từ URL: bấm rồi chờ URL đổi, không dùng check()
  const running = page
    .getByRole('complementary', { name: 'Bộ lọc' })
    .getByRole('group', { name: 'Loại sản phẩm' })
    .getByRole('checkbox', { name: /^Chạy bộ/ })
  await running.click()
  await expect(page).toHaveURL(/category=giay-chay-bo/)
  await expect(running).toBeChecked()

  await page.getByRole('article').first().getByRole('link').click()
  await pickAnyAvailableSize(page)
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()

  // Chưa đăng nhập nên chỉ vào giỏ tạm trong trình duyệt (WEB-12), không ghi gì lên server
  await expect(page.getByRole('dialog', { name: 'Đã thêm vào giỏ' })).toBeVisible()
  await page.getByRole('button', { name: 'Tiếp tục mua sắm' }).click()
  await expect(page.getByRole('link', { name: /^Giỏ hàng ?: 1 món$/ })).toBeVisible()
})

test('SMOKE-2 (FR-AUTH-02, FR-AUTH-05): tài khoản smoke đăng nhập, xem "Đơn hàng", đăng xuất', async ({
  page,
}) => {
  await page.goto('/dang-nhap')
  await logIn(page, smokeAccount())
  await page.goto('/tai-khoan/don-hang')
  await expect(page.getByRole('heading', { name: 'Đơn hàng' })).toBeVisible()

  // Đăng xuất để thu hồi refresh token, không để lại phiên mỗi lần deploy
  // Nút "Đăng xuất" có ở cả menu trên header và cột bên trang tài khoản: chỉ bấm nút trong menu
  const accountMenu = page
    .getByRole('group')
    .filter({ has: page.locator('summary', { hasText: 'Tài khoản:' }) })
  await accountMenu.locator('summary').click()
  await accountMenu.getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(page.getByRole('link', { name: 'Đăng nhập' })).toBeVisible()
})

// Tồn kho trên trang thật đổi theo khách mua, nên không chọn trước size nào: lấy phối màu đầu
// tiên còn một size bất kỳ
async function pickAnyAvailableSize(page: Page): Promise<void> {
  // Radio phối màu và size đều sr-only; khách bấm vào label bọc radio
  const swatches = page.getByRole('group', { name: 'Phối màu' }).locator('label')
  const sizes = page
    .getByRole('group', { name: 'Chọn size' })
    .locator('label')
    .filter({ has: page.getByRole('radio', { disabled: false }) })
  await swatches.first().waitFor()
  const count = await swatches.count()
  for (let index = 0; index < count; index += 1) {
    const radio = swatches.nth(index).getByRole('radio')
    await swatches.nth(index).click()
    // Phối màu nằm trên URL (?mau=): chờ trang đổi xong rồi mới đọc size, kẻo đọc size của màu cũ
    await expect(page).toHaveURL(new RegExp(`mau=${await radio.getAttribute('value')}`))
    if ((await sizes.count()) > 0) {
      await sizes.first().click()
      await expect(sizes.first().getByRole('radio')).toBeChecked()
      return
    }
  }
  throw new Error('Sản phẩm đầu tiên không còn size nào ở mọi phối màu')
}

// Tài khoản khách riêng cho smoke test, không có đơn; mật khẩu là secret của environment production
function smokeAccount(): { email: string; password: string } {
  const email = process.env['SMOKE_EMAIL']
  const password = process.env['SMOKE_PASSWORD']
  if (!email || !password) throw new Error('Thiếu SMOKE_EMAIL hoặc SMOKE_PASSWORD')
  return { email, password }
}
