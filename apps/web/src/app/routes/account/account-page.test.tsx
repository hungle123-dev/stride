import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { json } from '@/testing/mocks/fake-http.ts'
import { fakeStore, sampleAddress, SIGNED_IN_USER } from '@/testing/mocks/fake-store.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const main = () => within(screen.getByRole('main'))

describe('AccountPage', () => {
  it('FR-AUTH-08: renames the shopper from the profile block', async () => {
    const store = fakeStore({
      addresses: [sampleAddress(1, { isDefault: true })],
      override: ({ method, path }) =>
        method === 'PATCH' && path === '/me'
          ? json({ ...SIGNED_IN_USER, fullName: 'Lê Minh' })
          : undefined,
    })
    renderApp('/tai-khoan')
    const user = userEvent.setup()

    expect(await main().findByRole('heading', { name: 'Chào Nguyễn An' })).toBeInTheDocument()
    expect(await main().findByText(/Người nhận 1/)).toBeInTheDocument()
    expect(await main().findByText('Chưa có đơn mua.')).toBeInTheDocument()

    await user.click(main().getByRole('button', { name: 'Chỉnh sửa' }))
    await user.clear(main().getByLabelText('Họ tên'))
    await user.type(main().getByLabelText('Họ tên'), 'Lê Minh')
    await user.click(main().getByRole('button', { name: 'Lưu' }))

    expect(await main().findByRole('heading', { name: 'Chào Lê Minh' })).toBeInTheDocument()
    expect(store.writes()).toEqual([
      { method: 'PATCH', path: '/me', body: { fullName: 'Lê Minh' } },
    ])
  })
})
