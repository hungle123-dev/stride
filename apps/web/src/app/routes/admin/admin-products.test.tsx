import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { fakeAdmin, sampleProduct } from '@/testing/mocks/fake-admin.ts'
import { problem } from '@/testing/mocks/fake-http.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

describe('admin product list', () => {
  it('FR-ADM-01: lists hidden products too, and searches by name or slug', async () => {
    fakeAdmin({
      products: [
        sampleProduct(1, { name: 'Pegasus 41' }),
        sampleProduct(2, { name: 'Air Max', isActive: false }),
      ],
    })
    const { router } = renderApp('/admin/san-pham')
    const ui = userEvent.setup()

    const hiddenRow = (await screen.findByRole('link', { name: 'Air Max' })).closest('tr')
    expect(within(hiddenRow as HTMLElement).getByText('Đang ẩn')).toBeInTheDocument()

    await ui.type(
      screen.getByRole('searchbox', { name: 'Tên, mã phối màu hoặc đường dẫn' }),
      'pegasus',
    )
    await ui.click(screen.getByRole('button', { name: 'Tìm' }))

    expect(router.state.location.search).toBe('?q=pegasus')
    expect(await screen.findByRole('link', { name: 'Pegasus 41' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Air Max' })).not.toBeInTheDocument()
  })
})

describe('admin product form', () => {
  it('FR-ADM-01: creates a hidden product with a server-generated slug', async () => {
    const server = fakeAdmin()
    const { router } = renderApp('/admin/san-pham/moi')
    const ui = userEvent.setup()

    await ui.type(await screen.findByLabelText('Tên sản phẩm'), 'Giày Chạy Đêm')
    expect(screen.getByLabelText('Đường dẫn sản phẩm')).not.toBeVisible()
    await ui.selectOptions(screen.getByLabelText('Danh mục'), 'giay-chay-bo')
    await ui.click(screen.getByRole('checkbox', { name: 'Chạy bộ' }))
    await ui.click(screen.getByRole('button', { name: 'Tạo sản phẩm' }))

    expect(
      await screen.findByRole('heading', { name: /Giày Chạy Đêm.*Đang ẩn/ }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin/san-pham/p1')
    expect(server.writes()[0]?.body).not.toHaveProperty('slug')
    expect(server.writes()[0]).toMatchObject({
      method: 'POST',
      path: '/admin/products',
      body: {
        name: 'Giày Chạy Đêm',
        category: 'giay-chay-bo',
        sports: ['chay-bo'],
        isActive: false,
      },
    })
  })

  it('FR-ADM-02: shows SLUG_TAKEN under the slug field', async () => {
    fakeAdmin({ products: [sampleProduct(1, { slug: 'da-co' })] })
    renderApp('/admin/san-pham/moi')
    const ui = userEvent.setup()

    await ui.type(await screen.findByLabelText('Tên sản phẩm'), 'Da có')
    await ui.click(screen.getByText('Tùy chỉnh đường dẫn'))
    await ui.type(screen.getByLabelText('Đường dẫn sản phẩm'), 'da-co')
    await ui.click(screen.getByText('Tùy chỉnh đường dẫn'))
    await ui.selectOptions(screen.getByLabelText('Danh mục'), 'giay')
    await ui.click(screen.getByRole('button', { name: 'Tạo sản phẩm' }))

    expect(await screen.findByText('Đường dẫn này đã có sản phẩm khác dùng.')).toBeInTheDocument()
    expect(screen.getByLabelText('Đường dẫn sản phẩm')).toHaveAttribute('aria-invalid', 'true')
  })

  it('FR-ADM-01: hides a product from the shop by unticking "Đang bán"', async () => {
    const server = fakeAdmin({ products: [sampleProduct(1, { name: 'Pegasus 41' })] })
    renderApp('/admin/san-pham/p1')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('checkbox', { name: 'Hiển thị trên cửa hàng' }))
    await ui.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

    expect(await screen.findByText('Đã lưu.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Pegasus 41/ })).toHaveTextContent('Đang ẩn')
    await ui.type(screen.getByLabelText('Tên sản phẩm'), ' mới')
    expect(screen.queryByText('Đã lưu.')).not.toBeInTheDocument()
    expect(server.writes()[0]).toMatchObject({
      method: 'PATCH',
      path: '/admin/products/p1',
      body: { isActive: false, slug: 'san-pham-1' },
    })
  })
})

describe('admin product form with unsaved changes', () => {
  it('WEB-14: asks before leaving, and only then', async () => {
    fakeAdmin({ products: [sampleProduct(1, { name: 'Pegasus 41' })] })
    const { router } = renderApp('/admin/san-pham/p1')
    const ui = userEvent.setup()
    const leave = async () => ui.click(screen.getAllByRole('link', { name: 'Đơn hàng' })[0]!)

    await ui.type(await screen.findByLabelText('Tên sản phẩm'), ' mới')
    await leave()
    await ui.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Huỷ' }))
    expect(router.state.location.pathname).toBe('/admin/san-pham/p1')

    await leave()
    await ui.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Rời đi' }))
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/admin/don-hang'))
  })
})

describe('admin product form when something fails', () => {
  const product = () => sampleProduct(1, { name: 'Pegasus 41' })
  const save = async () => {
    const ui = userEvent.setup()
    await ui.click(await screen.findByRole('button', { name: 'Lưu thay đổi' }))
  }

  it('FR-ADM-01: keeps the sports when the list of sports cannot be loaded', async () => {
    const server = fakeAdmin({
      products: [product()],
      override: ({ path }) =>
        path === '/admin/sports' ? problem(500, 'INTERNAL_ERROR') : undefined,
    })
    renderApp('/admin/san-pham/p1')

    await save()

    await screen.findByText('Đã lưu.')
    expect(server.writes()[0]?.body).not.toHaveProperty('sports')
  })

  it('FR-ADM-02: shows an API error for a field the form does not mark', async () => {
    fakeAdmin({
      products: [product()],
      override: ({ method }) =>
        method === 'PATCH'
          ? problem(400, 'VALIDATION_ERROR', [{ path: 'description', message: 'Mô tả quá dài' }])
          : undefined,
    })
    renderApp('/admin/san-pham/p1')

    await save()

    expect(await screen.findByRole('alert')).toHaveTextContent('Mô tả quá dài')
  })
})
