import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CATEGORY_TREE, fakeApi, SPORTS } from '@/testing/mocks/fake-api.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  vi.restoreAllMocks()
})

function setup() {
  fakeApi({ '/categories': { data: CATEGORY_TREE }, '/sports': { data: SPORTS } })
  renderApp('/')
  return userEvent.setup()
}

const nav = () => screen.getByRole('navigation', { name: 'Danh mục chính' })

describe('mega menu', () => {
  it('FR-CAT-01: opens a gender panel with category and sport links', async () => {
    const user = setup()
    const men = within(nav()).getByRole('button', { name: 'Nam' })

    await user.click(men)

    expect(men).toHaveAttribute('aria-expanded', 'true')
    expect(await within(nav()).findByRole('link', { name: 'Giày' })).toHaveAttribute(
      'href',
      '/san-pham?gender=MEN&category=giay',
    )
    expect(within(nav()).getByRole('link', { name: 'Yoga' })).toHaveAttribute(
      'href',
      '/san-pham?gender=MEN&sport=yoga',
    )
    expect(within(nav()).getByRole('link', { name: 'Sale' })).toHaveAttribute(
      'href',
      '/san-pham?onSale=true',
    )
  })

  it('NFR-06: works with the keyboard and closes on Escape with focus restored', async () => {
    const user = setup()
    const women = within(nav()).getByRole('button', { name: 'Nữ' })
    await within(nav()).findByRole('link', { name: 'Sale' })

    women.focus()
    await user.keyboard('{Enter}')
    expect(women).toHaveAttribute('aria-expanded', 'true')
    await within(nav()).findByRole('link', { name: 'Yoga' })

    await user.tab()
    expect(document.activeElement).toHaveAttribute('href', '/san-pham?gender=WOMEN&sort=newest')

    await user.keyboard('{Escape}')
    expect(women).toHaveAttribute('aria-expanded', 'false')
    expect(women).toHaveFocus()
  })

  it('NFR-06: closes when focus leaves the menu', async () => {
    const user = setup()
    const kids = within(nav()).getByRole('button', { name: 'Trẻ em' })
    await user.click(kids)
    expect(kids).toHaveAttribute('aria-expanded', 'true')

    screen.getByRole('link', { name: 'STRIDE' }).focus()
    await user.tab({ shift: true })

    expect(kids).toHaveAttribute('aria-expanded', 'false')
  })

  it('FR-CAT-01: shows only one panel at a time', async () => {
    const user = setup()
    await user.click(within(nav()).getByRole('button', { name: 'Nam' }))
    await user.click(within(nav()).getByRole('button', { name: 'Nữ' }))

    expect(within(nav()).getByRole('button', { name: 'Nam' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(document.getElementById('mega-MEN')).not.toBeVisible()
    expect(document.getElementById('mega-WOMEN')).toBeVisible()
  })
})

describe('mobile menu', () => {
  it('NFR-06: slides open, expands a gender and closes on Escape', async () => {
    const user = setup()
    const open = screen.getByRole('button', { name: 'Menu' })
    expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument()

    await user.click(open)

    const dialog = await screen.findByRole('dialog', { name: 'Menu' })
    expect(within(dialog).getByRole('button', { name: 'Đóng' })).toHaveFocus()
    await user.click(within(dialog).getByRole('button', { name: 'Nam' }))
    expect(await within(dialog).findByRole('link', { name: 'Bóng rổ' })).toHaveAttribute(
      'href',
      '/san-pham?gender=MEN&category=giay-bong-ro',
    )

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument()
    expect(open).toHaveFocus()
  })
})

describe('header search', () => {
  it('FR-CAT-06: searches from any page and asks for at least 2 characters', async () => {
    fakeApi({ '/categories': { data: CATEGORY_TREE }, '/sports': { data: SPORTS } })
    const { router } = renderApp('/')
    const user = userEvent.setup()
    const box = screen.getByRole('searchbox', { name: 'Tìm sản phẩm' })

    await user.type(box, 'a{Enter}')
    expect(screen.getByRole('status')).toHaveTextContent('Nhập ít nhất 2 ký tự')
    expect(router.state.location.pathname).toBe('/')

    await user.type(box, 'ir')
    expect(screen.queryByText('Nhập ít nhất 2 ký tự')).not.toBeInTheDocument()
    await user.keyboard('{Enter}')
    expect(router.state.location.pathname + router.state.location.search).toBe('/san-pham?q=air')
  })

  it('FR-CAT-06: suggests matching products while typing and hides them on Escape', async () => {
    const card = {
      productSlug: 'stride-air',
      styleCode: 'SA1-001',
      name: 'Stride Air',
      subtitle: 'Giày chạy bộ',
      image: null,
    }
    fakeApi({
      '/categories': { data: CATEGORY_TREE },
      '/sports': { data: SPORTS },
      '/products': { data: [card], meta: { page: 1, limit: 5, total: 1, totalPages: 1 } },
    })
    renderApp('/gio-hang')
    const user = userEvent.setup()

    await user.type(screen.getByRole('searchbox', { name: 'Tìm sản phẩm' }), 'air')
    const list = await screen.findByRole('list', { name: 'Gợi ý sản phẩm' })
    expect(within(list).getByRole('link')).toHaveAttribute(
      'href',
      '/san-pham/stride-air?mau=SA1-001',
    )

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('list', { name: 'Gợi ý sản phẩm' })).not.toBeInTheDocument()
  })
})
