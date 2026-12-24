import { Suspense } from 'react'
import { Outlet } from 'react-router'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { AccountNav } from '@/features/auth/index.ts'

/** Khung các trang tài khoản: menu trái 240 px từ `lg`, trên mobile là hàng liên kết cuộn ngang. */
export function AccountLayout() {
  return (
    <div className="mx-auto grid grid-cols-1 max-w-[1240px] items-start gap-5 lg:gap-y-9 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-21 lg:pt-9">
      <AccountNav />
      {/* Trang tài khoản tải riêng: chỉ phần nội dung chờ, menu trái hiện ngay */}
      <Suspense fallback={<LoadingMessage />}>
        <Outlet />
      </Suspense>
    </div>
  )
}
