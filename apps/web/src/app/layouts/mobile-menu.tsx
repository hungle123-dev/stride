import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ButtonLink } from '@/components/ui/button-link.tsx'
import { Icon, type IconName } from '@/components/ui/icon.tsx'
import { useSession } from '@/features/auth/index.ts'
import {
  GENDER_MENU,
  productListPath,
  type CategoryNode,
  type MenuGender,
} from '@/features/catalog/index.ts'

const ICON_BUTTON = 'grid size-11 place-items-center rounded-full hover:bg-neutral-200'

function GenderSection({
  gender,
  label,
  categories,
  onNavigate,
}: {
  gender: MenuGender
  label: string
  categories: CategoryNode[]
  onNavigate: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  return (
    <li>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={`mobile-${gender}`}
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center justify-between py-3 text-2xl font-medium"
      >
        {label}
        <Icon
          name="chevron-down"
          className={`size-6 motion-safe:transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      <ul
        id={`mobile-${gender}`}
        hidden={!expanded}
        className="space-y-3 pb-4 font-medium text-neutral-500"
      >
        <li>
          <Link to={productListPath({ gender })} onClick={onNavigate} className="text-ink">
            Tất cả hàng {label.toLowerCase()}
          </Link>
        </li>
        {categories
          .flatMap((root) => [root, ...root.children])
          .map((node) => (
            <li key={node.id}>
              <Link to={productListPath({ gender, category: node.slug })} onClick={onNavigate}>
                {node.name}
              </Link>
            </li>
          ))}
      </ul>
    </li>
  )
}

const SHORTCUTS: { to: string; label: string; icon: IconName }[] = [
  { to: '/gio-hang', label: 'Giỏ hàng', icon: 'bag' },
  { to: '/tai-khoan/don-hang', label: 'Đơn hàng', icon: 'box' },
  { to: '/tai-khoan/yeu-thich', label: 'Yêu thích', icon: 'heart' },
]

/** Phần tài khoản cuối menu: màn hẹp không có dải tiện ích nên lối vào nằm ở đây. */
function AccountLinks({ onNavigate }: { onNavigate: () => void }) {
  const { user, isPending } = useSession()
  const links =
    user?.role === 'ADMIN'
      ? [...SHORTCUTS, { to: '/admin', label: 'Quản trị', icon: 'home' } as const]
      : SHORTCUTS
  return (
    <div className="space-y-9 pt-9">
      {!isPending && user === null && (
        <div className="space-y-4">
          <p className="text-xl font-medium text-neutral-500">
            Tham gia Stride để lưu địa chỉ, giữ yêu thích và theo dõi đơn.
          </p>
          <div className="flex gap-2">
            <ButtonLink to="/dang-ky" onClick={onNavigate}>
              Tham gia
            </ButtonLink>
            <ButtonLink to="/dang-nhap" variant="secondary" onClick={onNavigate}>
              Đăng nhập
            </ButtonLink>
          </div>
        </div>
      )}
      <ul className="space-y-2 font-medium">
        {links.map(({ to, label, icon }) => (
          <li key={to}>
            <Link to={to} onClick={onNavigate} className="flex h-11 items-center gap-4">
              <Icon name={icon} />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Menu trượt trên màn hình hẹp (WEB-01). Esc hoặc nút Đóng trả focus về nút mở. */
export function MobileMenu({ categories }: { categories: CategoryNode[] }) {
  const [open, setOpen] = useState(false)
  const openButton = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (open) closeButton.current?.focus()
  }, [open])

  const close = () => {
    setOpen(false)
    openButton.current?.focus()
  }

  return (
    <>
      <button
        type="button"
        ref={openButton}
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen(true)}
        className={ICON_BUTTON}
      >
        <Icon name="menu" />
        <span className="sr-only">Menu</span>
      </button>
      {/* Lớp mờ phía sau: bấm ra ngoài thì đóng, như mọi ngăn kéo trên điện thoại */}
      {open && (
        <div
          aria-hidden="true"
          onClick={close}
          className="fixed inset-0 z-30 bg-ink/36 backdrop-blur-xs"
        />
      )}
      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        aria-hidden={!open}
        inert={!open}
        onKeyDown={(event) => event.key === 'Escape' && close()}
        className={`fixed inset-y-0 right-0 z-40 w-full overflow-y-auto bg-white px-6 py-4 motion-safe:transition-transform motion-safe:duration-300 ${
          open ? 'translate-x-0' : 'invisible translate-x-full'
        }`}
      >
        <div className="mb-4 flex justify-end">
          <button
            type="button"
            ref={closeButton}
            onClick={close}
            className={`${ICON_BUTTON} bg-neutral-100`}
          >
            <Icon name="close" />
            <span className="sr-only">Đóng</span>
          </button>
        </div>
        <ul>
          <li className="py-3 text-2xl font-medium">
            <Link to={productListPath({ sort: 'newest' })} onClick={() => setOpen(false)}>
              Mới & Nổi bật
            </Link>
          </li>
          {GENDER_MENU.map(({ gender, label }) => (
            <GenderSection
              key={gender}
              gender={gender}
              label={label}
              categories={categories}
              onNavigate={() => setOpen(false)}
            />
          ))}
          <li className="py-3 text-2xl font-medium">
            <Link to={productListPath({ onSale: 'true' })} onClick={() => setOpen(false)}>
              Sale
            </Link>
          </li>
        </ul>
        <AccountLinks onNavigate={() => setOpen(false)} />
      </div>
    </>
  )
}
