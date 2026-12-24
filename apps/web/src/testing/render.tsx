import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { routes } from '@/app/router.tsx'
import { SessionSync } from '@/features/auth/index.ts'

/** Render ứng dụng ở một URL, với QueryClient mới và không thử lại khi lỗi. Trả kèm router để test điều hướng. */
export function renderApp(url = '/') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(routes, { initialEntries: [url] })
  const result = render(
    <QueryClientProvider client={queryClient}>
      <SessionSync />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { ...result, router }
}
