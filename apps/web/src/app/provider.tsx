import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { useSessionSync } from '@/features/auth/index.ts'
import { retryTransient } from '@/lib/api-client.ts'

/** Mọi provider dùng chung của ứng dụng; router nằm ở `main.tsx` vì test dùng router riêng. */
export function AppProvider({ children }: { children: ReactNode }) {
  // Tạo trong state để mỗi lần mount (StrictMode mount hai lần) giữ đúng một cache
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: retryTransient, refetchOnWindowFocus: false } },
      }),
  )
  return (
    <QueryClientProvider client={queryClient}>
      <SessionSync />
      {children}
    </QueryClientProvider>
  )
}

function SessionSync() {
  useSessionSync()
  return null
}
