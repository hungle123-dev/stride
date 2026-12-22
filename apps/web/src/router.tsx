import { createBrowserRouter } from 'react-router'
import { SiteLayout } from './components/layout/site-layout.tsx'
import { AddressBookPage } from './pages/address-book-page.tsx'
import { CartPage } from './pages/cart-page.tsx'
import { CheckoutPage } from './pages/checkout-page.tsx'
import { HomePage } from './pages/home-page.tsx'
import { LoginPage } from './pages/login-page.tsx'
import { MyOrdersPage } from './pages/my-orders-page.tsx'
import { NotFoundPage } from './pages/not-found-page.tsx'
import { OrderDetailPage } from './pages/order-detail-page.tsx'
import { OrderPlacedPage } from './pages/order-placed-page.tsx'
import { ProductDetailPage } from './pages/product-detail-page.tsx'
import { ProductListPage } from './pages/product-list-page.tsx'
import { RegisterPage } from './pages/register-page.tsx'

export const routes = [
  {
    element: <SiteLayout />,
    children: [
      { index: true, path: '/', element: <HomePage /> },
      { path: '/san-pham', element: <ProductListPage /> },
      { path: '/san-pham/:slug', element: <ProductDetailPage /> },
      { path: '/dang-nhap', element: <LoginPage /> },
      { path: '/dang-ky', element: <RegisterPage /> },
      { path: '/tai-khoan/dia-chi', element: <AddressBookPage /> },
      { path: '/tai-khoan/don-hang', element: <MyOrdersPage /> },
      { path: '/tai-khoan/don-hang/:code', element: <OrderDetailPage /> },
      { path: '/gio-hang', element: <CartPage /> },
      { path: '/thanh-toan', element: <CheckoutPage /> },
      { path: '/dat-hang-thanh-cong/:code', element: <OrderPlacedPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
