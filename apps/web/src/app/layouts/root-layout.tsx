import { lazy, Suspense, type ComponentType } from 'react'
import { Outlet, ScrollRestoration, type Location } from 'react-router'

// Tải ngay sau lần vẽ đầu nên có sẵn trước khi khách kịp bấm gì. Tải hỏng thì trang vẫn dùng được,
// chỉ thiếu thông báo; không để lỗi này thay cả trang bằng trang báo lỗi
const Toaster = lazy<ComponentType>(() =>
  import('@/components/ui/toaster.tsx').then(
    ({ Toaster: component }) => ({ default: component }),
    () => ({ default: () => null }),
  ),
)

// Lần mở đầu tiên của mỗi tab luôn có key 'default': gõ URL khác hay quay về từ VNPay sẽ nhận nhầm
// chỗ cuộn của trang trước, nên khi đó phân biệt theo địa chỉ
const scrollKey = ({ key, pathname, search }: Location) =>
  key === 'default' ? pathname + search : key

/**
 * Gốc của mọi trang, kể cả quản trị. Sang trang mới thì về đầu trang, Back thì về chỗ đang xem; đổi
 * bộ lọc hay phối màu trên cùng trang thì giữ nguyên chỗ (`preventScrollReset` ở nơi gọi).
 */
export function RootLayout() {
  return (
    <>
      <Outlet />
      <Suspense fallback={null}>
        <Toaster />
      </Suspense>
      <ScrollRestoration getKey={scrollKey} />
    </>
  )
}
