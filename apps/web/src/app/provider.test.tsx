import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useSession } from '@/features/auth/index.ts'
import { ApiError, setSession } from '@/lib/api-client.ts'
import { renderApp } from '@/testing/render.tsx'
import { AppProvider } from './provider.tsx'

const user = {
  id: 'u1',
  email: 'an@example.com',
  fullName: 'Nguyễn An',
  role: 'CUSTOMER' as const,
  permissions: [],
  emailVerified: true,
}
const unavailable = () => new Response('', { status: 503 })

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

describe('AppProvider', () => {
  it.each([
    ['signs out', null],
    ['becomes another user', { accessToken: 't2', user: { ...user, id: 'u2' } }],
  ])('REF-11: drops private data when the session %s', async (_case, next) => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ accessToken: 't', user }))
    let client: QueryClient | undefined
    function Probe() {
      client = useQueryClient()
      return <p>{useSession().user?.id}</p>
    }
    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    )
    await screen.findByText('u1')
    client?.setQueryData(['me', 'cart'], { items: [] })

    setSession(next)

    await waitFor(() => expect(client?.getQueryData(['me', 'cart'])).toBeUndefined())
  })

  it.each([
    [404, 1],
    [503, 2],
  ])('REF-11: a query failing with %i is called %i time(s)', async (status, calls) => {
    const queryFn = vi.fn(() => Promise.reject(new ApiError(status, 'X', 'X', undefined)))
    function Probe() {
      const query = useQuery({ queryKey: ['probe'], queryFn, retryDelay: 1 })
      return <p>{query.isError ? 'failed' : 'loading'}</p>
    }
    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    )

    await screen.findByText('failed')

    expect(queryFn).toHaveBeenCalledTimes(calls)
  })

  it('REF-11: keeps a signed-in page when refreshing the session fails for now', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => unavailable())

    const { router } = renderApp('/thanh-toan')

    expect(await screen.findByRole('button', { name: 'Tải lại' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/thanh-toan')
  })
})
