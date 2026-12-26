import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ErrorMessage } from './error-message.tsx'

function Orders({ load }: { load: () => Promise<string> }) {
  const orders = useQuery({ queryKey: ['orders'], queryFn: load, retry: false })
  if (orders.isError) return <ErrorMessage what="đơn hàng" error={orders.error} />
  return <p>{orders.data ?? 'Đang tải'}</p>
}

describe('ErrorMessage', () => {
  it('NFR-06: loads the failed data again on demand', async () => {
    let calls = 0
    const load = () =>
      ++calls === 1 ? Promise.reject(new Error('mất mạng')) : Promise.resolve('1 đơn')
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Orders load={load} />
      </QueryClientProvider>,
    )

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Thử lại' }))

    expect(await screen.findByText('1 đơn')).toBeInTheDocument()
  })
})
