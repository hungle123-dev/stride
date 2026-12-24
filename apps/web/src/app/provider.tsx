import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'

/** Mọi provider dùng chung của ứng dụng; router nằm ở `main.tsx` vì test dùng router riêng. */
export function AppProvider({ children }: { children: ReactNode }) {
  // Tạo trong state để mỗi lần mount (StrictMode mount hai lần) giữ đúng một cache
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // Lỗi 4xx là lỗi thật, thử lại không giúp gì; chỉ thử lại một lần cho lỗi mạng, 5xx
          queries: { retry: 1, refetchOnWindowFocus: false },
        },
      }),
  )
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
