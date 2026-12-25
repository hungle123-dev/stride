import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { ADMIN_USER } from '@/testing/mocks/fake-admin.ts'
import { fakeApi } from '@/testing/mocks/fake-api.ts'
import { renderApp } from '@/testing/render.tsx'

const entry = { position: 0, isActive: true, productCount: 3 }
const categories = [
  { ...entry, id: 'c1', name: 'Giày', slug: 'giay', parentId: null },
  { ...entry, id: 'c2', name: 'Chạy bộ', slug: 'chay-bo', parentId: 'c1' },
]

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

describe('admin categories and sports', () => {
  it('FR-ADM-15: hides a category and adds a sport', async () => {
    const api = fakeApi({
      '/auth/refresh': { accessToken: 'token', user: ADMIN_USER },
      '/admin/categories': { data: categories },
      '/admin/categories/c2': { ...categories[1], isActive: false },
      '/admin/sports': { data: [] },
    })
    renderApp('/admin/danh-muc')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Sửa Chạy bộ' }))
    await ui.click(screen.getByRole('checkbox', { name: 'Hiện trên menu và bộ lọc' }))
    await ui.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

    await ui.click(screen.getByRole('link', { name: 'Môn thể thao' }))
    await ui.click(screen.getByRole('button', { name: 'Thêm môn' }))
    const panel = within(screen.getByRole('dialog', { name: 'Thêm môn' }))
    await ui.type(panel.getByLabelText('Tên'), 'Yoga')
    await ui.click(panel.getByRole('button', { name: 'Thêm' }))

    const sent = api.mock.calls.filter(([, init]) => init?.method !== 'GET' && init?.body)
    expect(
      sent.map(([url, init]) => `${init?.method} ${String(url)} ${String(init?.body)}`),
    ).toEqual(
      expect.arrayContaining([
        expect.stringContaining(
          '/admin/categories/c2 {"name":"Chạy bộ","position":0,"parentId":"c1","isActive":false}',
        ),
        expect.stringContaining('/admin/sports {"name":"Yoga","position":0}'),
      ]),
    )
  })
})
