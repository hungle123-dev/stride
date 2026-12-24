import { lazy, type ComponentType } from 'react'
import { createBrowserRouter, type RouteObject } from 'react-router'
import { LoginPage } from '../features/auth/login-page.tsx'
import { RegisterPage } from '../features/auth/register-page.tsx'
import { RequireLogin } from '../features/auth/require-login.tsx'
import { HomePage } from '../features/catalog/home-page.tsx'
import { ProductDetailPage } from '../features/catalog/product-detail-page.tsx'
import { ProductListPage } from '../features/catalog/product-list-page.tsx'
import { NotFoundPage } from '../shared/not-found-page.tsx'
import { SiteLayout } from './site-layout.tsx'

/**
 * Trang tải riêng (WEB-13): `name` là tên component export trong module, nên đổi tên trang mà quên
 * sửa ở đây thì `tsc` báo lỗi. Dùng cho trang quản trị, nơi cả khung trang cũng tải riêng.
 */
function lazyRoute<K extends string, M extends Record<K, ComponentType>>(
  load: () => Promise<M>,
  name: K,
) {
  return async () => ({ Component: (await load())[name] })
}

/**
 * Trang khách tải riêng: khác `lazyRoute`, header và footer hiện ngay, chỉ phần nội dung chờ
 * (`Suspense` ở `SiteLayout`).
 */
function lazyPage<K extends string, M extends Record<K, ComponentType>>(
  load: () => Promise<M>,
  name: K,
) {
  const Page = lazy<ComponentType>(async () => ({ default: (await load())[name] }))
  return <Page />
}

export const routes: RouteObject[] = [
  {
    element: <SiteLayout />,
    children: [
      { index: true, path: '/', element: <HomePage /> },
      { path: '/san-pham', element: <ProductListPage /> },
      { path: '/san-pham/:slug', element: <ProductDetailPage /> },
      { path: '/dang-nhap', element: <LoginPage /> },
      { path: '/dang-ky', element: <RegisterPage /> },
      {
        // Trang sau đăng nhập đều tải riêng (WEB-13, UI-01): ba trang đo LCP (chủ, danh sách, chi
        // tiết) không cần chúng, nên JS tải ngay còn chỗ cho giao diện mới
        element: <RequireLogin />,
        children: [
          {
            path: '/tai-khoan/dia-chi',
            element: lazyPage(
              () => import('../features/account/address-book-page.tsx'),
              'AddressBookPage',
            ),
          },
          {
            path: '/tai-khoan/don-hang',
            element: lazyPage(
              () => import('../features/orders/my-orders-page.tsx'),
              'MyOrdersPage',
            ),
          },
          {
            path: '/tai-khoan/don-hang/:code',
            element: lazyPage(
              () => import('../features/orders/order-detail-page.tsx'),
              'OrderDetailPage',
            ),
          },
          {
            path: '/tai-khoan/yeu-thich',
            element: lazyPage(
              () => import('../features/favorites/favorites-page.tsx'),
              'FavoritesPage',
            ),
          },
          {
            path: '/gio-hang',
            element: lazyPage(() => import('../features/cart/cart-page.tsx'), 'CartPage'),
          },
          {
            path: '/thanh-toan',
            element: lazyPage(() => import('../features/orders/checkout-page.tsx'), 'CheckoutPage'),
          },
          {
            path: '/dat-hang-thanh-cong/:code',
            element: lazyPage(
              () => import('../features/orders/order-placed-page.tsx'),
              'OrderPlacedPage',
            ),
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    // Chưa đăng nhập thì sang trang đăng nhập như trang khách; AdminLayout kiểm tiếp vai trò
    element: <RequireLogin />,
    children: [
      {
        // Tải riêng (WEB-13): khách không phải tải mã của trang quản trị
        path: '/admin',
        lazy: lazyRoute(() => import('../features/admin/admin-layout.tsx'), 'AdminLayout'),
        children: [
          {
            index: true,
            lazy: lazyRoute(() => import('../features/admin/admin-home-page.tsx'), 'AdminHomePage'),
          },
          {
            path: 'san-pham',
            lazy: lazyRoute(
              () => import('../features/admin/admin-products-page.tsx'),
              'AdminProductsPage',
            ),
          },
          {
            path: 'san-pham/moi',
            lazy: lazyRoute(
              () => import('../features/admin/admin-product-new-page.tsx'),
              'AdminProductNewPage',
            ),
          },
          {
            path: 'san-pham/:id',
            lazy: lazyRoute(
              () => import('../features/admin/admin-product-page.tsx'),
              'AdminProductPage',
            ),
          },
          {
            path: 'ton-kho',
            lazy: lazyRoute(
              () => import('../features/admin/admin-low-stock-page.tsx'),
              'AdminLowStockPage',
            ),
          },
          {
            path: 'don-hang',
            lazy: lazyRoute(
              () => import('../features/admin/admin-orders-page.tsx'),
              'AdminOrdersPage',
            ),
          },
          {
            path: 'don-hang/:code',
            lazy: lazyRoute(
              () => import('../features/admin/admin-order-page.tsx'),
              'AdminOrderPage',
            ),
          },
          {
            path: 'danh-gia',
            lazy: lazyRoute(
              () => import('../features/admin/admin-reviews-page.tsx'),
              'AdminReviewsPage',
            ),
          },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
