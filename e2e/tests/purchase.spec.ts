import { expect, test, type Page } from '@playwright/test'
import { CUSTOMER } from '../support/config.ts'
import { logIn, sizeName, sizeRadio } from '../support/ui.ts'

const SIZE = '42'

// Hành trình 1 của docs/07-test-plan.md mục 4.5, bấm như khách thật từ trang chủ
test('E2E-1 (FR-CAT-03, FR-CART-02, FR-CART-06, FR-CART-07, FR-ORD-01, FR-ORD-09): mua giày chạy nam size 42 rồi thấy đơn trong "Đơn hàng"', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('region', { name: 'Mua cho ai?' }).getByRole('link', { name: 'Nam' }).click()
  await filterRunningShoes(page)

  await page.getByRole('article').first().getByRole('link').click()
  await pickColorwayWithSize(page)
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()

  // Chưa đăng nhập: vào giỏ tạm của trình duyệt (WEB-12), xem được ngay (FR-CART-07)
  await expect(page.getByText('Đã thêm vào giỏ.')).toBeVisible()
  // Chrome tính tên là "Giỏ hàng : 1 món" (có dấu cách trước phần chữ ẩn), jsdom thì không
  await expect(page.getByRole('link', { name: /^Giỏ hàng ?: 1 món$/ })).toBeVisible()
  await page.getByRole('link', { name: 'Xem giỏ hàng' }).click()
  await expect(page.getByRole('heading', { name: 'Giỏ hàng' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Sản phẩm trong giỏ' })).toContainText(`Size ${SIZE}`)
  await page
    .getByRole('complementary', { name: 'Tóm tắt đơn' })
    .getByRole('link', { name: 'Thanh toán' })
    .click()

  // Tới bước thanh toán mới đăng nhập, rồi quay lại đúng bước đó với giỏ tạm đã gộp vào
  await expect(page).toHaveURL(/\/dang-nhap/)
  expect(await logIn(page, CUSTOMER)).toContain('/thanh-toan')

  await addAddress(page)
  await page.getByRole('button', { name: 'Đặt hàng' }).click()

  await expect(page.getByRole('heading', { name: 'Cảm ơn, đơn đã đặt' })).toBeVisible()
  const code = (await page.getByRole('main').locator('strong').first().textContent()) ?? ''
  expect(code).toMatch(/^STR-\d{6}-[A-Z0-9]{6}$/)

  await page.getByRole('link', { name: 'Xem đơn hàng' }).click()
  await expect(page.getByRole('heading', { name: `Đơn ${code}` })).toBeVisible()
  await page.getByRole('link', { name: 'Tất cả đơn hàng' }).click()
  await expect(page.getByRole('heading', { name: 'Đơn hàng' })).toBeVisible()
  await expect(page.getByText(code)).toBeVisible()
})

// Checkbox lọc lấy trạng thái từ URL, nên đổi sau một nhịp điều hướng: bấm rồi chờ, không dùng check()
async function filterRunningShoes(page: Page): Promise<void> {
  await expect(page).toHaveURL(/gender=MEN/)
  const filters = page.getByRole('complementary', { name: 'Bộ lọc' })
  const running = filters
    .getByRole('group', { name: 'Danh mục' })
    .getByRole('checkbox', { name: /^Chạy bộ/ })
  await running.click()
  await expect(page).toHaveURL(/category=giay-chay-bo/)
  await expect(running).toBeChecked()
  const size = filters
    .getByRole('group', { name: 'Size' })
    .getByRole('checkbox', { name: new RegExp(`^${SIZE} `) })
  await size.click()
  await expect(page).toHaveURL(new RegExp(`size=${SIZE}`))
  await expect(size).toBeChecked()
}

// Lọc size 42 chỉ bảo đảm sản phẩm còn size đó ở một phối màu nào đó, nên tìm phối màu còn size
async function pickColorwayWithSize(page: Page): Promise<void> {
  // Radio bị ẩn (sr-only); khách bấm vào ô ảnh, tức là label bọc radio
  const swatches = page.getByRole('group', { name: 'Phối màu' }).locator('label')
  const size = sizeRadio(page, SIZE)
  // count() không tự chờ: đợi trang chi tiết tải xong đã
  await swatches.first().waitFor()
  const count = await swatches.count()
  // Thử phối màu cuối trước, để hành trình có bước đổi phối màu thật
  for (let index = count - 1; index >= 0; index -= 1) {
    const radio = swatches.nth(index).getByRole('radio')
    await swatches.nth(index).click()
    // Phối màu nằm trên URL (?mau=): chờ trang đổi xong rồi mới đọc size, kẻo đọc size của màu cũ
    await expect(page).toHaveURL(new RegExp(`mau=${await radio.getAttribute('value')}`))
    await expect(radio).toBeChecked()
    if (await size.isEnabled()) {
      await chooseSize(page)
      return
    }
  }
  throw new Error(`Không phối màu nào còn size ${SIZE}`)
}

// Radio size cũng sr-only: bấm vào ô size (label) như khách
async function chooseSize(page: Page): Promise<void> {
  const group = page.getByRole('group', { name: 'Chọn size' })
  await group
    .locator('label')
    // `has` phải là locator tương đối, tính từ trong label
    .filter({ has: page.getByRole('radio', { name: sizeName(SIZE) }) })
    .click()
  await expect(sizeRadio(page, SIZE)).toBeChecked()
}

// Lần đầu tài khoản seed chưa có địa chỉ nên form thêm nhanh mở sẵn; chạy lại thì phải bấm mở.
// Số nhà khác nhau mỗi lần để tìm đúng địa chỉ vừa thêm.
async function addAddress(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { name: '1. Giao tới' })).toBeVisible()
  const addButton = page.getByRole('button', { name: 'Thêm địa chỉ mới' })
  if (await addButton.isVisible()) await addButton.click()
  const street = `${Date.now() % 10_000} Lê Lợi`
  await page.getByLabel('Tên người nhận').fill('Nguyễn Văn Minh')
  await page.getByLabel('Số điện thoại').fill('0912345678')
  await page.getByLabel('Số nhà, tên đường').fill(street)
  await page.getByLabel('Phường, xã').fill('Bến Nghé')
  await page.getByLabel('Quận, huyện').fill('Quận 1')
  await page.getByLabel('Tỉnh, thành phố').fill('TP. Hồ Chí Minh')
  await page.getByRole('button', { name: 'Lưu địa chỉ' }).click()
  await expect(page.getByRole('radio', { name: `Nguyễn Văn Minh, ${street}` })).toBeChecked()
}
