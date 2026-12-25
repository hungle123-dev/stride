import { Link } from 'react-router'

const TAB =
  'inline-flex h-11 items-center border-b-2 border-transparent px-3 text-sm font-medium whitespace-nowrap text-neutral-500 hover:text-ink aria-[current=true]:border-brand aria-[current=true]:font-bold aria-[current=true]:text-ink'

/** Hàng tab gạch chân, mỗi tab là một URL. */
export function LinkTabs({
  label,
  tabs,
}: {
  label: string
  tabs: { label: string; to: string; current: boolean }[]
}) {
  return (
    <ul aria-label={label} className="flex overflow-x-auto border-b border-neutral-200">
      {tabs.map((tab) => (
        <li key={tab.to}>
          <Link to={tab.to} aria-current={tab.current ? 'true' : undefined} className={TAB}>
            {tab.label}
          </Link>
        </li>
      ))}
    </ul>
  )
}
