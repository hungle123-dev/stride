import { createBrowserRouter } from 'react-router'
import { SiteLayout } from './components/site-layout.tsx'
import { HomePage } from './pages/home-page.tsx'
import { NotFoundPage } from './pages/not-found-page.tsx'
import { ProductDetailPage } from './pages/product-detail-page.tsx'
import { ProductListPage } from './pages/product-list-page.tsx'

export const routes = [
  {
    element: <SiteLayout />,
    children: [
      { index: true, path: '/', element: <HomePage /> },
      { path: '/san-pham', element: <ProductListPage /> },
      { path: '/san-pham/:slug', element: <ProductDetailPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
