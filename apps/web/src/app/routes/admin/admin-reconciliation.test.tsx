import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { fakeAdmin } from '@/testing/mocks/fake-admin.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => setSession(null))

describe('AdminReconciliationPage', () => {
  it('FR-PAY-08: shows mismatches with a link to the order, and days not fully checked', async () => {
    fakeAdmin()
    renderApp('/admin/doi-soat')

    expect(await screen.findByText('24/12/2026')).toBeInTheDocument()
    expect(screen.getByText(/Số tiền ở VNPay khác/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'ST-1' })).toHaveAttribute(
      'href',
      '/admin/don-hang/ST-1',
    )
    expect(screen.getByText('Chưa kiểm hết')).toBeInTheDocument()
    expect(screen.getByText('Không có lệch')).toBeInTheDocument()
  })
})
