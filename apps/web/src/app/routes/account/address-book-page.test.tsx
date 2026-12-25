import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Address } from '@/features/account/api/addresses-api.ts'
import { REGIONS_PATH } from '@/features/account/api/regions-api.ts'
import { setSession } from '@/lib/api-client.ts'
import { CATEGORY_TREE, SPORTS } from '@/testing/mocks/fake-api.ts'
import { json, noContent, problem, readRequest, type Request } from '@/testing/mocks/fake-http.ts'
import { REGIONS } from '@/testing/mocks/fake-regions.ts'
import { sampleAddress, SIGNED_IN_USER } from '@/testing/mocks/fake-store.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

/** Server giả có sổ địa chỉ trong bộ nhớ; ghi lại các request ghi để test kiểm tra. */
function fakeServer(
  initial: Address[],
  { signedIn = true, createFails = '', readFails = false, removeFails = false } = {},
) {
  let items = [...initial]
  const writes: Request[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const request = readRequest(input, init)
    const { method, path } = request
    const body = request.body as Partial<Address>
    if (path === REGIONS_PATH) return json(REGIONS)
    if (path === '/categories') return json({ data: CATEGORY_TREE })
    if (path === '/sports') return json({ data: SPORTS })
    if (path === '/auth/refresh')
      return signedIn
        ? json({ accessToken: 't', user: SIGNED_IN_USER })
        : problem(401, 'UNAUTHENTICATED')
    if (method !== 'GET') writes.push(request)
    if (readFails && method === 'GET') return problem(500, 'INTERNAL_ERROR')
    if (removeFails && method === 'DELETE') return problem(500, 'INTERNAL_ERROR')
    if (path === '/me/addresses' && method === 'GET') return json({ data: items })
    if (path === '/me/addresses' && method === 'POST') {
      if (createFails) return problem(422, createFails)
      const created = sampleAddress(items.length + 100, {
        ...body,
        isDefault: items.length === 0 || body.isDefault === true,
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
    return noContent()
  })
  return writes
}

/** Thẻ của một địa chỉ, tìm theo dòng "tên · số điện thoại" (không trùng phần chữ ẩn của nút). */
async function findCard(name: string): Promise<HTMLElement> {
  // Mỗi thẻ địa chỉ có tiêu đề là tên người nhận (kèm nhãn "Mặc định" nếu có)
  const title = await screen.findByRole(
    'heading',
    { name: new RegExp(`^${name}`) },
    { timeout: 3000 },
  )
  return title.closest('li') as HTMLElement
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
    ] as const) {
      await ui.type(screen.getByLabelText(label), value)
    }
    await ui.selectOptions(screen.getByLabelText('Tỉnh, thành phố'), 'Thành phố Hà Nội')
    await ui.selectOptions(screen.getByLabelText('Phường, xã'), 'Phường Ba Đình')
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
    const writes = fakeServer([sampleAddress(1, { isDefault: true }), sampleAddress(2)])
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
    const writes = fakeServer([sampleAddress(1, { isDefault: true })])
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
    const writes = fakeServer([sampleAddress(1, { isDefault: true }), sampleAddress(2)])
    renderApp('/tai-khoan/dia-chi')
    const ui = userEvent.setup()
    const remove = async () => ui.click(await buttonIn('Người nhận 2', /^Xoá/))

    await remove()
    await ui.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Huỷ' }))
    expect(writes).toEqual([])
    await remove()
    await ui.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xoá địa chỉ' }))

    await vi.waitFor(() => expect(screen.queryByText(/Người nhận 2/)).toBeNull())
    expect(writes).toEqual([{ method: 'DELETE', path: '/me/addresses/a2', body: undefined }])
  })

  it('WEB-07: explains why adding is blocked at 10 addresses', async () => {
    fakeServer(Array.from({ length: 10 }, (_, i) => sampleAddress(i + 1, { isDefault: i === 0 })))
    renderApp('/tai-khoan/dia-chi')

    const add = await screen.findByRole('button', { name: 'Thêm địa chỉ' })

    await vi.waitFor(() => expect(add).toBeDisabled())
    expect(add).toHaveAccessibleDescription(/đã đủ 10 địa chỉ/)
  })

  it('WEB-07: shows ADDRESS_LIMIT_REACHED from the server clearly', async () => {
    fakeServer([sampleAddress(1, { isDefault: true })], { createFails: 'ADDRESS_LIMIT_REACHED' })
    renderApp('/tai-khoan/dia-chi')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Thêm địa chỉ' }))
    const form = screen.getByRole('button', { name: 'Lưu địa chỉ' }).closest('form') as HTMLElement
    for (const input of within(form).getAllByRole('textbox')) await ui.type(input, '0901234567')
    await within(form).findByRole('option', { name: 'Thành phố Hà Nội' })
    await ui.selectOptions(screen.getByLabelText('Tỉnh, thành phố'), 'Thành phố Hà Nội')
    await ui.selectOptions(screen.getByLabelText('Phường, xã'), 'Phường Ba Đình')
    await ui.click(screen.getByRole('button', { name: 'Lưu địa chỉ' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('đã đủ 10 địa chỉ')
  })
})

describe('address book when the server fails', () => {
  it('FR-AUTH-06: does not claim the book is empty when it cannot be loaded', async () => {
    fakeServer([], { readFails: true })
    renderApp('/tai-khoan/dia-chi')

    await screen.findByText(/Không tải được sổ địa chỉ/)
    expect(screen.queryByText('Bạn chưa lưu địa chỉ nào')).not.toBeInTheDocument()
  })

  it('FR-AUTH-06: says an address could not be deleted', async () => {
    fakeServer([sampleAddress(1, { recipientName: 'An' })], { removeFails: true })
    renderApp('/tai-khoan/dia-chi')
    const card = await findCard('An')

    await userEvent.click(within(card).getByRole('button', { name: /Xoá/ }))
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Xoá địa chỉ' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent('Không làm được')
  })
})
