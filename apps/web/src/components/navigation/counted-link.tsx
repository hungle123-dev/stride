import { Link } from 'react-router'
import { Icon } from '@/components/display/icon.tsx'

interface CountedLinkProps {
  to: string
  icon: 'heart' | 'bag'
  label: string
  count: number
}

export function CountedLink({ to, icon, label, count }: CountedLinkProps) {
  return (
    <Link
      to={to}
      className="relative grid size-11 shrink-0 place-items-center rounded-full hover:bg-neutral-100 motion-safe:transition-colors"
    >
      <Icon name={icon} />
      <span className="sr-only">
        {label}
        {count > 0 ? ': ' + count + ' món' : ''}
      </span>
      {count > 0 && (
        <span
          key={count}
          aria-hidden="true"
          className="counter absolute -top-0.5 -right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ink px-1 text-[11px] leading-none font-semibold text-white ring-2 ring-white"
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}
