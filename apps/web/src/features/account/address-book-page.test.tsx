import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../shared/api-client.ts'
import { CATEGORY_TREE, SPORTS } from '../../test/mock-api.ts'
import { renderApp } from '../../test/render.tsx'
import type { Address } from './addresses-api.ts'

const user = { id: 'u1', email: 'an@example.com', fullName: 'Nguyễn An', role: 'CUSTOMER' }

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const address = (n: number, extra: Partial<Address> = {}): Address => ({
  id: `a${n}`,
  recipientName: `Người nhận ${n}`,
  phone: '0901234567',
  province: 'Hà Nội',
  district: 'Quận Ba Đình',
  ward: 'Phường Kim Mã',
  street: `${n} Kim Mã`,
  isDefault: false,
  ...extra,
})

const json = (body: unknown, status = 200) => Response.json(body, { status })
const problem = (status: number, code: string) =>
  new Response(JSON.stringify({ status, code, title: code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })

/** Server giả có sổ địa chỉ trong bộ nhớ; ghi lại các request ghi để test kiểm tra. */
function fakeServer(initial: Address[], { signedIn = true, createFails = '' } = {}) {
  let items = [...initial]
  const writes: { method: string; path: string; body: unknown }[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const path = String(input).replace(/^\/api\/v1/, '')
    const method = init?.method ?? 'GET'
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    if (path === '/categories') return json({ data: CATEGORY_TREE })
    if (path === '/sports') return json({ data: SPORTS })
    if (path === '/auth/refresh')
      return signedIn ? json({ accessToken: 't', user }) : problem(401, 'UNAUTHENTICATED')
    if (method !== 'GET') writes.push({ method, path, body })
    if (path === '/me/addresses' && method === 'GET') return json({ items })
    if (path === '/me/addresses' && method === 'POST') {
      if (createFails) return problem(422, createFails)
      const created = address(items.length + 100, {
        ...body,
        isDefault: items.length === 0 || body.isDefault,
      })
      items = [...items.map((a) => (created.isDefault ? { ...a, isDefault: false } : a)), created]
      return json(created, 201)
    }
    const id = path.split('/').pop()
    if (method === 'PATCH') {
      items = items.map((a) =>
        a.id === id ? { ...a, ...body } : body.isDefault ? { ...a, isDefault: false } : a,
      )
      return json(items.find((a) => a.id === id))
    }
    items = items.filter((a) => a.id !== id)
    return new Response(null, { status: 204 })
  })
  return writes
}

/** Thẻ của một địa chỉ, tìm theo dòng "tên · số điện thoại" (không trùng phần chữ ẩn của nút). */
async function findCard(name: string): Promise<HTMLElement> {
  const line = await screen.findByText(`${name} ·`, { exact: false }, { timeout: 3000 })
  return line.closest('li') as HTMLElement
}

const buttonIn = async (name: string, label: RegExp) =>
  within(await findCard(name)).getByRole('button', { name: label })

describe('address book page', () => {
  it('WEB-07: sends a signed-out visitor to sign in and back', async () => {
    fakeServer([], { signedIn: false })
    const { router } = renderApp('/tai-khoan/dia-chi')

    await vi.waitFor(() =>
      expect(router.state.location.pathname + router.state.location.search).toBe(
        '/dang-nhap?tiep=%2Ftai-khoan%2Fdia-chi',
      ),
    )
  })

  it('WEB-07: adds an address after checking the fields', async () => {
    const writes = fakeServer([])
    renderApp('/tai-khoan/dia-chi')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Thêm địa chỉ' }))
    await ui.type(screen.getByLabelText('Số điện thoại'), '0123')
    await ui.click(screen.getByRole('button', { name: 'Lưu địa chỉ' }))
    expect(screen.getByLabelText('Tên người nhận')).toHaveFocus()
    expect(screen.getByLabelText('Số điện thoại')).toHaveAccessibleDescription(
      'Số điện thoại di động không hợp lệ.',
    )
    expect(writes).toEqual([])

    for (const [label, value] of [
      ['Tên người nhận', 'Nguyễn An'],
      ['Số nhà, tên đường', '12 Kim Mã'],
      ['Phường, xã', 'Phường Kim Mã'],
      ['Quận, huyện', 'Quận Ba Đình'],
      ['Tỉnh, thành phố', 'Hà Nội'],
    ] as const) {
      await ui.type(screen.getByLabelText(label), value)
    }
    await ui.clear(screen.getByLabelText('Số điện thoại'))
    await ui.type(screen.getByLabelText('Số điện thoại'), '0901 234 567')
    await ui.click(screen.getByRole('button', { name: 'Lưu địa chỉ' }))

    expect(await screen.findByText('Mặc định')).toBeInTheDocument()
    expect(writes[0]).toMatchObject({
      method: 'POST',
      body: { recipientName: 'Nguyễn An', isDefault: false },
    })
  })

  it('WEB-07: makes another address the default', async () => {
    const writes = fakeServer([address(1, { isDefault: true }), address(2)])
    renderApp('/tai-khoan/dia-chi')
    const ui = userEvent.setup()

    await ui.click(await buttonIn('Người nhận 2', /^Đặt làm mặc định/))

    await vi.waitFor(async () =>
      expect(within(await findCard('Người nhận 2')).getByText('Mặc định')).toBeInTheDocument(),
    )
    expect(within(await findCard('Người nhận 1')).queryByText('Mặc định')).toBeNull()
    expect(writes).toEqual([
      { method: 'PATCH', path: '/me/addresses/a2', body: { isDefault: true } },
    ])
  })

  it('WEB-07: edits an address without touching the default flag', async () => {
    const writes = fakeServer([address(1, { isDefault: true })])
    renderApp('/tai-khoan/dia-chi')
    const ui = userEvent.setup()

    await ui.click(await buttonIn('Người nhận 1', /^Sửa/))
    await ui.clear(screen.getByLabelText('Số nhà, tên đường'))
    await ui.type(screen.getByLabelText('Số nhà, tên đường'), '99 Đội Cấn')
    await ui.click(screen.getByRole('button', { name: 'Lưu địa chỉ' }))

    expect(await screen.findByText(/99 Đội Cấn/)).toBeInTheDocument()
    expect(writes[0]?.body).toMatchObject({ street: '99 Đội Cấn' })
    expect(writes[0]?.body).not.toHaveProperty('isDefault')
  })

  it('WEB-07: deletes only after confirmation', async () => {
    const writes = fakeServer([address(1, { isDefault: true }), address(2)])
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    renderApp('/tai-khoan/dia-chi')
    const ui = userEvent.setup()
    const remove = async () => ui.click(await buttonIn('Người nhận 2', /^Xoá/))

    await remove()
    expect(writes).toEqual([])
    await remove()

    await vi.waitFor(() => expect(screen.queryByText(/Người nhận 2/)).toBeNull())
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(writes).toEqual([{ method: 'DELETE', path: '/me/addresses/a2', body: undefined }])
  })

  it('WEB-07: explains why adding is blocked at 10 addresses', async () => {
    fakeServer(Array.from({ length: 10 }, (_, i) => address(i + 1, { isDefault: i === 0 })))
    renderApp('/tai-khoan/dia-chi')

    const add = await screen.findByRole('button', { name: 'Thêm địa chỉ' })

    await vi.waitFor(() => expect(add).toBeDisabled())
    expect(add).toHaveAccessibleDescription(/đã đủ 10 địa chỉ/)
  })

  it('WEB-07: shows ADDRESS_LIMIT_REACHED from the server clearly', async () => {
    fakeServer([address(1, { isDefault: true })], { createFails: 'ADDRESS_LIMIT_REACHED' })
    renderApp('/tai-khoan/dia-chi')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Thêm địa chỉ' }))
    const form = screen.getByRole('button', { name: 'Lưu địa chỉ' }).closest('form') as HTMLElement
    for (const input of within(form).getAllByRole('textbox')) await ui.type(input, '0901234567')
    await ui.click(screen.getByRole('button', { name: 'Lưu địa chỉ' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('đã đủ 10 địa chỉ')
  })
})
