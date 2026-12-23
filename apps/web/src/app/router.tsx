import { createBrowserRouter, type RouteObject } from 'react-router'
import { AddressBookPage } from '../features/account/address-book-page.tsx'
import { LoginPage } from '../features/auth/login-page.tsx'
import { RegisterPage } from '../features/auth/register-page.tsx'
import { RequireLogin } from '../features/auth/require-login.tsx'
import { CartPage } from '../features/cart/cart-page.tsx'
import { HomePage } from '../features/catalog/home-page.tsx'
import { ProductDetailPage } from '../features/catalog/product-detail-page.tsx'
import { ProductListPage } from '../features/catalog/product-list-page.tsx'
import { CheckoutPage } from '../features/orders/checkout-page.tsx'
import { MyOrdersPage } from '../features/orders/my-orders-page.tsx'
import { OrderDetailPage } from '../features/orders/order-detail-page.tsx'
import { OrderPlacedPage } from '../features/orders/order-placed-page.tsx'
import { NotFoundPage } from '../shared/not-found-page.tsx'
import { SiteLayout } from './site-layout.tsx'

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
        element: <RequireLogin />,
        children: [
          { path: '/tai-khoan/dia-chi', element: <AddressBookPage /> },
          { path: '/tai-khoan/don-hang', element: <MyOrdersPage /> },
          { path: '/tai-khoan/don-hang/:code', element: <OrderDetailPage /> },
          { path: '/gio-hang', element: <CartPage /> },
          { path: '/thanh-toan', element: <CheckoutPage /> },
          { path: '/dat-hang-thanh-cong/:code', element: <OrderPlacedPage /> },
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
        lazy: async () => ({
          Component: (await import('../features/admin/admin-layout.tsx')).AdminLayout,
        }),
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import('../features/admin/admin-home-page.tsx')).AdminHomePage,
            }),
          },
          {
            path: 'san-pham',
            lazy: async () => ({
              Component: (await import('../features/admin/admin-products-page.tsx'))
                .AdminProductsPage,
            }),
          },
          {
            path: 'san-pham/moi',
            lazy: async () => ({
              Component: (await import('../features/admin/admin-product-new-page.tsx'))
                .AdminProductNewPage,
            }),
          },
          {
            path: 'san-pham/:id',
            lazy: async () => ({
              Component: (await import('../features/admin/admin-product-page.tsx'))
                .AdminProductPage,
            }),
          },
          {
            path: 'ton-kho',
            lazy: async () => ({
              Component: (await import('../features/admin/admin-low-stock-page.tsx'))
                .AdminLowStockPage,
            }),
          },
          {
            path: 'don-hang',
            lazy: async () => ({
              Component: (await import('../features/admin/admin-orders-page.tsx')).AdminOrdersPage,
            }),
          },
          {
            path: 'don-hang/:code',
            lazy: async () => ({
              Component: (await import('../features/admin/admin-order-page.tsx')).AdminOrderPage,
            }),
          },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
