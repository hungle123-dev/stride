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

const tab = (name: string) => within(nav()).getByRole('link', { name })
const toggle = (name: string) => within(nav()).getByRole('button', { name: `Mở menu ${name}` })

describe('mega menu', () => {
  it('FR-CAT-01 (UX-03): hovering a tab opens its panel, clicking the tab opens the listing', async () => {
    fakeApi({ '/categories': { data: CATEGORY_TREE }, '/sports': { data: SPORTS } })
    const { router } = renderApp('/')
    const user = userEvent.setup()

    await user.hover(tab('Nam'))

    expect(await within(nav()).findByRole('link', { name: 'Tất cả giày' })).toHaveAttribute(
      'href',
      '/san-pham?gender=MEN&category=giay',
    )
    expect(within(nav()).getByRole('link', { name: 'Yoga' })).toHaveAttribute(
      'href',
      '/san-pham?gender=MEN&sport=yoga',
    )

    await user.click(tab('Nam'))
    expect(router.state.location.search).toBe('?gender=MEN')
    expect(within(nav()).queryByRole('link', { name: 'Yoga' })).not.toBeInTheDocument()
  })

  it('FR-CAT-01 (UX-03): new arrivals and sale have panels too', async () => {
    const user = setup()

    await user.hover(tab('Mới & Nổi bật'))
    expect(await within(nav()).findByRole('link', { name: 'Cho nữ' })).toHaveAttribute(
      'href',
      '/san-pham?sort=newest&gender=WOMEN',
    )

    await user.hover(tab('Sale'))
    expect(await within(nav()).findByRole('link', { name: 'Quần áo' })).toHaveAttribute(
      'href',
      '/san-pham?onSale=true&category=quan-ao',
    )
    expect(document.getElementById('mega-new')).not.toBeVisible()
  })

  it('NFR-06: works with the keyboard and closes on Escape with focus restored', async () => {
    const user = setup()
    const women = toggle('Nữ')

    women.focus()
    await user.keyboard('{Enter}')
    expect(women).toHaveAttribute('aria-expanded', 'true')
    await within(nav()).findByRole('link', { name: 'Hàng mới về' })

    await user.tab()
    expect(document.activeElement).toHaveAttribute('href', '/san-pham?gender=WOMEN&sort=newest')

    await user.keyboard('{Escape}')
    expect(women).toHaveAttribute('aria-expanded', 'false')
    expect(women).toHaveFocus()
  })

  it('NFR-06: closes when focus leaves the menu', async () => {
    const user = setup()
    const kids = toggle('Trẻ em')
    await user.click(kids)
    expect(kids).toHaveAttribute('aria-expanded', 'true')

    screen.getByRole('link', { name: 'STRIDE' }).focus()
    await user.tab({ shift: true })

    expect(kids).toHaveAttribute('aria-expanded', 'false')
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

    await user.type(box, 'ir{Enter}')
    expect(router.state.location.pathname + router.state.location.search).toBe('/san-pham?q=air')
  })
})
