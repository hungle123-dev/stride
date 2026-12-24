import { useEffect, useRef, type RefObject } from 'react'
import { Link } from 'react-router'
import { Icon } from '@/components/ui/icon.tsx'
import { useSignOut } from '@/features/auth/api/use-session.ts'
import { ACCOUNT_LINKS } from '@/features/auth/utils/account-links.ts'
import type { SessionUser } from '@/lib/api-client.ts'

const ITEM = 'block px-4 py-2 text-sm hover:bg-neutral-100'

/** Tên khách đang đăng nhập, bấm vào mở menu tài khoản. */
export function MemberMenu({ user }: { user: SessionUser }) {
  const { signOut, isPending: signingOut } = useSignOut()
  const details = useRef<HTMLDetailsElement>(null)
  const close = useCloseOutside(details)
  const links =
    user.role === 'ADMIN' ? [{ to: '/admin', label: 'Quản trị' }, ...ACCOUNT_LINKS] : ACCOUNT_LINKS
  return (
    <details ref={details} className="relative ml-auto shrink-0">
      <summary className="flex cursor-pointer list-none items-center gap-2 hover:text-neutral-500 [&::-webkit-details-marker]:hidden">
        <span className="sr-only">Tài khoản: </span>
        <span>
          <span aria-hidden="true">Chào, </span>
          {user.fullName}
        </span>
        <Icon name="user" className="size-5" />
      </summary>
      <div className="absolute right-0 z-30 mt-2 w-52 rounded-xl bg-white py-2 shadow-float">
        {links.map(({ to, label }) => (
          <Link key={to} to={to} className={ITEM} onClick={close}>
            {label}
          </Link>
        ))}
        <button
          type="button"
          className={`${ITEM} w-full text-left`}
          disabled={signingOut}
          onClick={() => {
            signOut()
            close()
          }}
        >
          Đăng xuất
        </button>
      </div>
    </details>
  )
}

/** `<details>` không tự đóng khi bấm ra ngoài hay Esc như một menu. Trả hàm đóng. */
function useCloseOutside(details: RefObject<HTMLDetailsElement | null>): () => void {
  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && details.current?.contains(event.target)) return
      details.current?.removeAttribute('open')
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || details.current?.open !== true) return
      details.current.removeAttribute('open')
      details.current.querySelector('summary')?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [details])
  return () => details.current?.removeAttribute('open')
}
