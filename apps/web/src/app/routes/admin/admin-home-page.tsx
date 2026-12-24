import { Link } from 'react-router'
import { ADMIN_SECTIONS } from '@/app/layouts/admin-sections.ts'

/** `/admin`: lối vào các mục quản trị. */
export function AdminHomePage() {
  return (
    <section className="space-y-4">
      <title>Quản trị | Stride</title>
      <h1 className="text-2xl font-bold">Quản trị</h1>
      <ul className="grid gap-4 sm:grid-cols-3">
        {ADMIN_SECTIONS.map((section) => (
          <li key={section.to}>
            <Link
              to={section.to}
              className="block rounded border border-neutral-200 bg-white p-6 font-medium hover:border-neutral-900"
            >
              {section.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
