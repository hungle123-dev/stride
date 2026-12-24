import { lazy, Suspense, useEffect } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { Icon } from '@/components/ui/icon.tsx'
import { productListPath, type CategoryNode, type Sport } from '@/features/catalog/index.ts'
import { MENU_TABS } from './menu-tabs.ts'
import { useMegaMenu } from './use-mega-menu.ts'

const loadPanel = async () => ({ default: (await import('./menu-panel.tsx')).MenuPanel })
const MenuPanel = lazy(loadPanel)

/**
 * Menu chính trên màn hình rộng (WEB-01). Mục nào cũng là liên kết: chuột bấm là đi, rê vào là mở
 * bảng. Bàn phím mở bảng bằng nút mũi tên cạnh mục, chỉ hiện khi Tab tới (mẫu "disclosure
 * navigation" của WAI-ARIA); Esc đóng và trả focus về nút; focus rời menu thì đóng.
 */
export function MegaMenu({ categories, sports }: { categories: CategoryNode[]; sports: Sport[] }) {
  const { open, close, hover, navProps, toggleProps } = useMegaMenu()
  const browsing = useBrowsingParams()
  // Tải sẵn sau lần vẽ đầu; tải hỏng thì lúc mở bảng sẽ thử lại
  useEffect(() => void loadPanel().catch(() => undefined), [])

  return (
    <nav aria-label="Danh mục chính" {...navProps}>
      <ul className="flex font-medium">
        {MENU_TABS.map((tab) => (
          <li key={tab.id} onMouseEnter={() => hover(tab.id)} className="flex items-center">
            <Link
              to={productListPath(tab.filter)}
              onClick={close}
              className="group/tab flex h-15 items-center px-3"
            >
              {/* Gạch chân ôm sát chữ; viền trong suốt giữ chỗ sẵn nên thanh không nhảy */}
              <span
                data-active={open === tab.id || isBrowsing(browsing, tab.filter) || undefined}
                className="border-b-2 border-transparent pt-1 pb-0.5 group-hover/tab:border-ink data-active:border-ink"
              >
                {tab.label}
              </span>
            </Link>
            <button
              type="button"
              aria-controls={`mega-${tab.id}`}
              aria-label={`Mở menu ${tab.label}`}
              className="sr-only rounded-full focus-visible:not-sr-only"
              {...toggleProps(tab.id)}
            >
              <Icon name="chevron-down" className="size-5" />
            </button>
            <div
              id={`mega-${tab.id}`}
              hidden={open !== tab.id}
              className="absolute inset-x-0 top-full z-20 bg-white"
            >
              {open === tab.id && (
                <Suspense fallback={null}>
                  <MenuPanel tab={tab} categories={categories} sports={sports} onNavigate={close} />
                </Suspense>
              )}
            </div>
          </li>
        ))}
      </ul>
      {open !== null && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-full z-10 h-dvh bg-ink/36 starting:opacity-0 motion-safe:transition-opacity"
        />
      )}
    </nav>
  )
}

/** Bộ lọc của trang danh sách đang xem; ở trang khác thì rỗng, không mục nào được gạch chân. */
function useBrowsingParams(): URLSearchParams {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  return pathname === productListPath() ? params : new URLSearchParams()
}

/** Đang xem đúng một giới tính thì gạch chân mục đó, kể cả khi lọc thêm; hai mục kia thì phải khớp hẳn. */
function isBrowsing(params: URLSearchParams, filter: Record<string, string>): boolean {
  if (filter['gender'] !== undefined) return params.get('gender') === filter['gender']
  return params.toString() === new URLSearchParams(filter).toString()
}
