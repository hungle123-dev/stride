import { lazy, type ComponentType } from 'react'
import { createBrowserRouter, Outlet, ScrollRestoration, type RouteObject } from 'react-router'
import { RequireLogin } from '@/features/auth/index.ts'
import { SiteLayout } from './layouts/site-layout.tsx'
import { HomePage } from './routes/home-page.tsx'
import { ProductDetailPage } from './routes/products/product-detail-page.tsx'
import { ProductListPage } from './routes/products/product-list-page.tsx'
import { UnexpectedErrorPage } from './routes/unexpected-error-page.tsx'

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

const pages: RouteObject[] = [
  {
    element: <SiteLayout />,
    children: [
      { index: true, path: '/', element: <HomePage /> },
      { path: '/san-pham', element: <ProductListPage /> },
      { path: '/san-pham/:slug', element: <ProductDetailPage /> },
      {
        path: '/mo-ban',
        element: lazyPage(() => import('./routes/drops/drops-page.tsx'), 'DropsPage'),
      },
      {
        path: '/gio-hang',
        element: lazyPage(() => import('./routes/checkout/cart-page.tsx'), 'CartPage'),
      },
      {
        path: '/dang-nhap',
        element: lazyPage(() => import('./routes/auth/login-page.tsx'), 'LoginPage'),
      },
      {
        path: '/quen-mat-khau',
        element: lazyPage(
          () => import('./routes/auth/forgot-password-page.tsx'),
          'ForgotPasswordPage',
        ),
      },
      {
        path: '/dat-lai-mat-khau',
        element: lazyPage(
          () => import('./routes/auth/reset-password-page.tsx'),
          'ResetPasswordPage',
        ),
      },
      {
        path: '/xac-minh-email',
        element: lazyPage(() => import('./routes/auth/verify-email-page.tsx'), 'VerifyEmailPage'),
      },
      {
        path: '/dang-ky',
        element: lazyPage(() => import('./routes/auth/register-page.tsx'), 'RegisterPage'),
      },
      {
        // Trang sau đăng nhập đều tải riêng (WEB-13, UI-01): ba trang đo LCP (chủ, danh sách, chi
        // tiết) không cần chúng, nên JS tải ngay còn chỗ cho giao diện mới
        element: <RequireLogin />,
        children: [
          {
            element: lazyPage(() => import('./layouts/account-layout.tsx'), 'AccountLayout'),
            children: [
              {
                path: '/tai-khoan',
                element: lazyPage(() => import('./routes/account/account-page.tsx'), 'AccountPage'),
              },
              {
                path: '/tai-khoan/dia-chi',
                element: lazyPage(
                  () => import('./routes/account/address-book-page.tsx'),
                  'AddressBookPage',
                ),
              },
              {
                path: '/tai-khoan/don-hang',
                element: lazyPage(
                  () => import('./routes/account/my-orders-page.tsx'),
                  'MyOrdersPage',
                ),
              },
              {
                path: '/tai-khoan/don-hang/:code',
                element: lazyPage(
                  () => import('./routes/account/order-detail-page.tsx'),
                  'OrderDetailPage',
                ),
              },
              {
                path: '/tai-khoan/yeu-thich',
                element: lazyPage(
                  () => import('./routes/account/favorites-page.tsx'),
                  'FavoritesPage',
                ),
              },
            ],
          },
          {
            path: '/thanh-toan',
            element: lazyPage(() => import('./routes/checkout/checkout-page.tsx'), 'CheckoutPage'),
          },
          {
            path: '/dat-hang-thanh-cong/:code',
            element: lazyPage(
              () => import('./routes/checkout/order-placed-page.tsx'),
              'OrderPlacedPage',
            ),
          },
        ],
      },
      { path: '*', element: lazyPage(() => import('./routes/not-found-page.tsx'), 'NotFoundPage') },
    ],
  },
  {
    // Chưa đăng nhập thì sang trang đăng nhập như trang khách; AdminLayout kiểm tiếp vai trò
    element: <RequireLogin />,
    children: [
      {
        // Tải riêng (WEB-13): khách không phải tải mã của trang quản trị
        path: '/admin',
        lazy: lazyRoute(() => import('./layouts/admin-layout.tsx'), 'AdminLayout'),
        children: [
          {
            index: true,
            lazy: lazyRoute(() => import('./routes/admin/admin-home-page.tsx'), 'AdminHomePage'),
          },
          {
            path: 'san-pham',
            lazy: lazyRoute(
              () => import('./routes/admin/admin-products-page.tsx'),
              'AdminProductsPage',
            ),
          },
          {
            path: 'san-pham/moi',
            lazy: lazyRoute(
              () => import('./routes/admin/admin-product-new-page.tsx'),
              'AdminProductNewPage',
            ),
          },
          {
            path: 'san-pham/:id',
            lazy: lazyRoute(
              () => import('./routes/admin/admin-product-page.tsx'),
              'AdminProductPage',
            ),
          },
          {
            path: 'ton-kho',
            lazy: lazyRoute(() => import('./routes/admin/admin-stock-page.tsx'), 'AdminStockPage'),
          },
          {
            path: 'don-hang',
            lazy: lazyRoute(
              () => import('./routes/admin/admin-orders-page.tsx'),
              'AdminOrdersPage',
            ),
          },
          {
            path: 'don-hang/:code',
            lazy: lazyRoute(() => import('./routes/admin/admin-order-page.tsx'), 'AdminOrderPage'),
          },
          {
            path: 'doi-tra',
            lazy: lazyRoute(
              () => import('./routes/admin/admin-returns-page.tsx'),
              'AdminReturnsPage',
            ),
          },
          {
            path: 'doi-soat',
            lazy: lazyRoute(
              () => import('./routes/admin/admin-reconciliation-page.tsx'),
              'AdminReconciliationPage',
            ),
          },
          {
            path: 'danh-gia',
            lazy: lazyRoute(
              () => import('./routes/admin/admin-reviews-page.tsx'),
              'AdminReviewsPage',
            ),
          },
          {
            path: 'mo-ban',
            lazy: lazyRoute(() => import('./routes/admin/admin-drops-page.tsx'), 'AdminDropsPage'),
          },
          {
            path: 'ma-giam-gia',
            lazy: lazyRoute(() => import('./routes/admin/admin-promo-page.tsx'), 'AdminPromoPage'),
          },
          {
            path: 'danh-muc',
            lazy: lazyRoute(
              () => import('./routes/admin/admin-taxonomy-page.tsx'),
              'AdminTaxonomyPage',
            ),
          },
          {
            path: 'khach-hang',
            lazy: lazyRoute(() => import('./routes/admin/admin-users-page.tsx'), 'AdminUsersPage'),
          },
          {
            path: 'nhat-ky',
            lazy: lazyRoute(() => import('./routes/admin/admin-audit-page.tsx'), 'AdminAuditPage'),
          },
        ],
      },
    ],
  },
]

export const routes: RouteObject[] = [{ errorElement: <UnexpectedErrorPage />, children: pages }]

export const router = createBrowserRouter([
  {
    element: (
      <>
        <ScrollRestoration />
        <Outlet />
      </>
    ),
    children: routes,
  },
])
