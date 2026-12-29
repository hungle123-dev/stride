import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { fakeAdmin, sampleColorway, sampleProduct } from '@/testing/mocks/fake-admin.ts'
import { problem } from '@/testing/mocks/fake-http.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const withColorway = () =>
  fakeAdmin({
    products: [
      sampleProduct(1, {
        colorways: [
          sampleColorway(1, {
            skus: [{ id: 'k1', size: '42', stock: 5, version: 0, isActive: true }],
          }),
        ],
      }),
    ],
  })

/** Điền cả giá trị một lần: test này kiểm thứ tự ảnh, không cần gõ từng phím (gõ từng phím làm test chậm quá 5 giây khi chạy cùng cả bộ). */
async function fill(ui: ReturnType<typeof userEvent.setup>, field: HTMLElement, value: string) {
  await ui.click(field)
  await ui.paste(value)
}

describe('admin colorways', () => {
  it('FR-ADM-01: adds a colorway with images in the order shown', async () => {
    const server = fakeAdmin({ products: [sampleProduct(1)] })
    renderApp('/admin/san-pham/p1')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Thêm phối màu' }))
    await fill(ui, screen.getByLabelText('Mã phối màu'), 'SPR-010')
    await fill(ui, screen.getByLabelText('Tên phối màu'), 'Xanh lá')
    await fill(ui, screen.getByLabelText('Giá gốc (VND)'), '2500000')
    await ui.click(screen.getByRole('checkbox', { name: 'Xanh lá' }))
    await fill(ui, screen.getByLabelText('URL ảnh 1'), 'https://img.vn/a.png')
    await fill(ui, screen.getByLabelText('Mô tả ảnh 1 (alt)'), 'Nhìn nghiêng')
    await ui.click(screen.getByRole('button', { name: 'Thêm ảnh' }))
    await fill(ui, screen.getByLabelText('URL ảnh 2'), 'https://img.vn/b.png')
    await fill(ui, screen.getByLabelText('Mô tả ảnh 2 (alt)'), 'Đế giày')
    await ui.click(screen.getByRole('button', { name: 'Đưa ảnh 2 lên' }))
    await ui.click(screen.getByRole('button', { name: 'Thêm phối màu' }))

    expect(await screen.findByRole('article', { name: 'SPR-010 · Xanh lá' })).toBeInTheDocument()
    expect(server.writes()[0]).toMatchObject({
      method: 'POST',
      path: '/admin/products/p1/colorways',
      body: {
        styleCode: 'SPR-010',
        price: 2_500_000,
        salePrice: null,
        colors: ['GREEN'],
        images: [
          { url: 'https://img.vn/b.png', alt: 'Đế giày' },
          { url: 'https://img.vn/a.png', alt: 'Nhìn nghiêng' },
        ],
      },
    })
  })

  it('FR-ADM-01: hides a size and shows it again', async () => {
    const server = withColorway()
    renderApp('/admin/san-pham/p1')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Ẩn size 42' }))
    await ui.click(await screen.findByRole('button', { name: 'Hiện size 42' }))

    expect(await screen.findByRole('button', { name: 'Ẩn size 42' })).toBeInTheDocument()
    expect(server.writes().map((w) => [w.method, w.path, w.body])).toEqual([
      ['PATCH', '/admin/skus/k1', { isActive: false }],
      ['PATCH', '/admin/skus/k1', { isActive: true }],
    ])
  })

  it('FR-ADM-02: shows a sale price that is not below the price under its field (BR-02)', async () => {
    withColorway()
    renderApp('/admin/san-pham/p1')
    const ui = userEvent.setup()
    const card = await screen.findByRole('article', { name: 'TST-001 · Đen/Trắng' })

    await ui.type(within(card).getByLabelText('Giá sale (VND)'), '3290000')
    await ui.click(within(card).getByRole('button', { name: 'Lưu phối màu' }))

    expect(
      await within(card).findByText('Giá sale phải lớn hơn 0 và nhỏ hơn giá gốc'),
    ).toBeInTheDocument()
    expect(within(card).getByLabelText('Giá sale (VND)')).toHaveAttribute('aria-invalid', 'true')
  })

  it('FR-ADM-02: sends 500.000 typed with a thousands separator as 500000', async () => {
    const server = withColorway()
    renderApp('/admin/san-pham/p1')
    const ui = userEvent.setup()
    const card = await screen.findByRole('article', { name: 'TST-001 · Đen/Trắng' })

    await ui.type(within(card).getByLabelText('Giá sale (VND)'), '500.000')
    await ui.click(within(card).getByRole('button', { name: 'Lưu phối màu' }))

    await within(card).findByText('Đã lưu.')
    expect(server.writes().at(-1)?.body).toMatchObject({ salePrice: 500_000 })
  })

  it('FR-ADM-02: adds a size, and refuses one the colorway already has', async () => {
    withColorway()
    renderApp('/admin/san-pham/p1')
    const ui = userEvent.setup()
    const card = await screen.findByRole('article', { name: 'TST-001 · Đen/Trắng' })
    const sizes = () => within(card).getByRole('list', { name: 'Size của TST-001' })

    await ui.type(within(card).getByLabelText('Thêm size'), '43')
    await ui.click(within(card).getByRole('button', { name: 'Thêm' }))
    expect(await within(sizes()).findByLabelText('Tồn size 43')).toHaveValue('0')

    await ui.type(within(card).getByLabelText('Thêm size'), '44, 42, 45')
    await ui.click(within(card).getByRole('button', { name: 'Thêm' }))
    expect(await within(card).findByText('42: Phối màu này đã có size đó.')).toBeInTheDocument()
    // Size trước đó đã thêm; phần chưa thêm còn lại trong ô để sửa
    expect(within(sizes()).getByLabelText('Tồn size 44')).toBeInTheDocument()
    expect(within(card).getByLabelText('Thêm size')).toHaveValue('42, 45')
  })

  it('FR-ADM-01: saving keeps the colour order, and an image error sits on the row typed', async () => {
    const server = fakeAdmin({
      products: [
        sampleProduct(1, { colorways: [sampleColorway(1, { colors: ['WHITE', 'BLACK'] })] }),
      ],
      override: ({ method }) =>
        method === 'PATCH'
          ? problem(400, 'VALIDATION_ERROR', [{ path: 'images.0.url', message: 'URL phải https' }])
          : undefined,
    })
    renderApp('/admin/san-pham/p1')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Thêm ảnh' }))
    await fill(ui, screen.getByLabelText('URL ảnh 2'), 'http://img.vn/a.png')
    await ui.click(screen.getByRole('button', { name: 'Lưu phối màu' }))

    const errors = await screen.findAllByText('URL phải https')
    const onRow = errors.filter((e) => e.closest('li') !== null)
    expect(onRow).toHaveLength(1)
    expect(onRow[0]?.closest('li')).toContainElement(screen.getByLabelText('URL ảnh 2'))
    expect(server.requests.at(-1)?.body).toMatchObject({ colors: ['WHITE', 'BLACK'] })
  })

  it('FR-ADM-01: asks before another colorway throws away unsaved edits', async () => {
    fakeAdmin({
      products: [
        sampleProduct(1, {
          colorways: [sampleColorway(1), sampleColorway(2, { name: 'Đỏ' })],
        }),
      ],
    })
    renderApp('/admin/san-pham/p1')
    const ui = userEvent.setup()

    await fill(ui, await screen.findByLabelText('Giá sale (VND)'), '1000000')
    await ui.click(screen.getByRole('button', { name: /TST-002/ }))

    expect(screen.getByRole('dialog', { name: 'Bỏ phần đang sửa?' })).toBeInTheDocument()
    expect(screen.getByRole('article', { name: /TST-001/ })).toBeInTheDocument()
    await ui.click(screen.getByRole('button', { name: 'Bỏ thay đổi' }))
    expect(screen.getByRole('article', { name: /TST-002/ })).toBeInTheDocument()
  })
})
