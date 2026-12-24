import { expect, test, type Page } from '@playwright/test'

// Trang chủ (M4.5): chỉ có chuyển động nhỏ bằng CSS, không có gì tự chạy (NFR-11, ADR-0010),
// và mọi ô, băng chuyền đều dẫn tới trang có hàng.

async function openHome(page: Page): Promise<void> {
  await page.goto('/')
  await page.getByRole('list', { name: 'Hàng mới về' }).waitFor()
  // Đợi cả cây danh mục, môn và hai băng chuyền về rồi mới đo
  await page.waitForLoadState('networkidle')
}

test.describe('khi bật giảm chuyển động', () => {
  test.use({ reducedMotion: 'reduce' })

  test('NFR-11: không phần tử nào có transition, animation hay cuộn mượt', async ({ page }) => {
    await openHome(page)
    const tile = page.getByRole('region', { name: 'Chọn theo môn thể thao' }).getByRole('listitem')
    await tile.first().hover()

    const moving = await page.evaluate(() =>
      [...document.querySelectorAll('*')]
        .filter((element) => {
          const style = getComputedStyle(element)
          // `transition-property: none` thì dù còn `duration` cũng không có gì chuyển động
          const durations = style.transitionDuration.split(',').map((d) => Number.parseFloat(d))
          const transitions = style.transitionProperty !== 'none' && durations.some((d) => d > 0)
          return transitions || style.animationName !== 'none' || style.scrollBehavior === 'smooth'
        })
        .map((element) => element.outerHTML.slice(0, 100)),
    )
    expect(moving).toEqual([])
    await expect(tile.first()).toHaveCSS('transform', 'none')
  })
})

test('NFR-11: không có gì tự chạy hay tự chuyển', async ({ page }) => {
  await openHome(page)
  const snapshot = () =>
    page.evaluate(() => ({
      pageY: window.scrollY,
      rails: [...document.querySelectorAll('main ul[tabindex="0"]')].map((ul) => ul.scrollLeft),
      animations: document.getAnimations().length,
    }))

  const before = await snapshot()
  expect(before.rails.length).toBeGreaterThan(0)
  expect(before.animations).toBe(0)
  // WCAG 2.2.2: nội dung tự chạy quá 5 giây phải dừng được; ở đây không có nội dung nào như vậy
  await page.waitForTimeout(6_000)
  expect(await snapshot()).toEqual(before)
})

test('NFR-06: nút xem tiếp, xem trước của băng chuyền dùng được bằng bàn phím', async ({
  page,
}) => {
  await openHome(page)
  const rail = page.getByRole('list', { name: 'Hàng mới về' })
  const previous = page.getByRole('button', { name: 'Hàng mới về: xem trước' })
  const next = page.getByRole('button', { name: 'Hàng mới về: xem tiếp' })
  await expect(previous).toBeDisabled()

  await next.focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => rail.evaluate((ul) => ul.scrollLeft)).toBeGreaterThan(0)
  await expect(previous).toBeEnabled()

  await previous.focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => rail.evaluate((ul) => ul.scrollLeft)).toBe(0)
})

test('FR-CAT-02: mọi link của trang chủ tới trang danh sách đều có sản phẩm', async ({ page }) => {
  await openHome(page)
  const hrefs = await page
    .getByRole('main')
    .locator('a[href^="/san-pham"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''))
  // Link tới trang chi tiết (thẻ sản phẩm) đã có hành trình E2E-1 kiểm; ở đây chỉ xét trang danh sách
  const listings = [...new Set(hrefs.filter((href) => !href.startsWith('/san-pham/')))]
  expect(listings.length).toBeGreaterThan(5)

  for (const href of listings) {
    await page.goto(href)
    await expect(page.getByRole('article').first(), `${href} không có sản phẩm`).toBeVisible()
  }
})
