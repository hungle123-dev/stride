import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { fakeAdmin } from '@/testing/mocks/fake-admin.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

describe('admin exports', () => {
  it('FR-ADM-16: downloads revenue for the chosen days', async () => {
    const paths: string[] = []
    fakeAdmin({
      override: ({ path }) => {
        if (!path.startsWith('/admin/exports/')) return undefined
        paths.push(path)
        return new Response('Ngày giao,Số đơn,Doanh thu', {
          headers: { 'Content-Type': 'text/csv' },
        })
      },
    })
    const save = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    URL.createObjectURL = () => 'blob:x'
    URL.revokeObjectURL = () => {}
    renderApp('/admin')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Xuất CSV' }))
    // Điền sẵn từ mùng 1 tới hôm nay; đổi được
    expect(screen.getByLabelText<HTMLInputElement>('Từ ngày').value).toMatch(/-01$/)
    await ui.clear(screen.getByLabelText('Từ ngày'))
    await ui.clear(screen.getByLabelText('Đến ngày'))
    await ui.type(screen.getByLabelText('Từ ngày'), '2026-12-01')
    await ui.type(screen.getByLabelText('Đến ngày'), '2026-12-25')
    await ui.click(screen.getByRole('button', { name: 'Tải doanh thu' }))

    await vi.waitFor(() => expect(save).toHaveBeenCalled())
    expect(paths).toEqual(['/admin/exports/revenue.csv?from=2026-12-01&to=2026-12-25'])
  })
})
