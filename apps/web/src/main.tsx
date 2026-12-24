import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import './index.css'
import { AppProvider } from '@/app/provider.tsx'
import { router } from '@/app/router.tsx'

document.addEventListener(
  'pointerdown',
  () => {
    document.documentElement.dataset.input = 'pointer'
  },
  true,
)
document.addEventListener(
  'keydown',
  (event) => {
    if (event.key === 'Tab' || event.key.startsWith('Arrow'))
      delete document.documentElement.dataset.input
  },
  true,
)

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element in index.html')

createRoot(root).render(
  <StrictMode>
    <AppProvider>
      <RouterProvider router={router} />
    </AppProvider>
  </StrictMode>,
)
