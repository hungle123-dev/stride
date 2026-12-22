import { expect, test, type Page } from '@playwright/test'
import { CUSTOMER } from '../support/config.ts'

const SIZE = '42'

// Hành trình 1 của docs/07-test-plan.md mục 4.5, bấm như khách thật từ trang chủ
test('E2E-1 (FR-CAT-03, FR-CART-02, FR-ORD-01, FR-ORD-09): mua giày chạy nam size 42 rồi thấy đơn trong "Đơn của tôi"', async ({
  page,
}) => {
  await page.goto('/')
  await page
    .getByRole('region', { name: 'Mua theo giới tính' })
    .getByRole('link', { name: 'Nam' })
    .click()
  await filterRunningShoes(page)

  await page.getByRole('article').first().getByRole('link').click()
  await pickColorwayWithSize(page)
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()

  // Chưa đăng nhập: sang trang đăng nhập rồi quay lại đúng sản phẩm, phối màu
  await expect(page).toHaveURL(/\/dang-nhap/)
  const productUrl = await logIn(page)
  expect(productUrl).toContain('/san-pham/')
  await chooseSize(page)
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await expect(page.getByText('Đã thêm vào giỏ.')).toBeVisible()

  await page.getByRole('link', { name: 'Xem giỏ hàng' }).click()
  await expect(page.getByRole('heading', { name: 'Giỏ hàng' })).toBeVisible()
  await page
    .getByRole('complementary', { name: 'Tóm tắt đơn hàng' })
    .getByRole('link', { name: 'Thanh toán' })
    .click()

  await addAddress(page)
  await page.getByRole('button', { name: 'Đặt hàng' }).click()

  await expect(page.getByRole('heading', { name: 'Đặt hàng thành công' })).toBeVisible()
  const code = (await page.locator('strong').first().textContent()) ?? ''
  expect(code).toMatch(/^STR-\d{6}-[A-Z0-9]{6}$/)

  await page.getByRole('link', { name: 'Xem đơn của tôi' }).click()
  await expect(page.getByRole('heading', { name: 'Đơn của tôi' })).toBeVisible()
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
  const size = sizeRadio(page)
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

// Size hết hàng có tên "42 (hết hàng)"; regex nhận cả hai nhưng không nhận "42.5"
const SIZE_NAME = new RegExp(`^${SIZE}( |$)`)

function sizeRadio(page: Page) {
  return page.getByRole('group', { name: 'Chọn size' }).getByRole('radio', { name: SIZE_NAME })
}

// Radio size cũng sr-only: bấm vào ô size (label) như khách
async function chooseSize(page: Page): Promise<void> {
  const group = page.getByRole('group', { name: 'Chọn size' })
  await group
    .locator('label')
    .filter({ has: page.getByRole('radio', { name: SIZE_NAME }) })
    .click()
  await expect(sizeRadio(page)).toBeChecked()
}

async function logIn(page: Page): Promise<string> {
  await page.getByLabel('Email').fill(CUSTOMER.email)
  await page.getByLabel('Mật khẩu').fill(CUSTOMER.password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).not.toHaveURL(/\/dang-nhap/)
  return page.url()
}

// Lần đầu tài khoản seed chưa có địa chỉ nên form thêm nhanh mở sẵn; chạy lại thì phải bấm mở.
// Số nhà khác nhau mỗi lần để tìm đúng địa chỉ vừa thêm.
async function addAddress(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { name: 'Địa chỉ giao hàng' })).toBeVisible()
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
