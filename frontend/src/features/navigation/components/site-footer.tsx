import Link from "next/link";
import { FOOTER_COLUMNS, LEGAL_LINKS } from "../content";

/** NAV-09 + LEG-01 (business details are placeholders: STRIDE is a portfolio project, not a real shop). */
export function SiteFooter() {
  return (
    <footer className="mt-auto bg-black text-white">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-6 py-12 sm:grid-cols-3 lg:grid-cols-5">
        {FOOTER_COLUMNS.map((column) => (
          <div key={column.title}>
            <h2 className="mb-4 text-sm font-bold tracking-wide uppercase">{column.title}</h2>
            <ul className="space-y-2">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-neutral-300 hover:text-white hover:underline">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-neutral-800">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-6 py-6 text-xs text-neutral-400 lg:flex-row lg:items-center lg:justify-between">
          <nav aria-label="Pháp lý" className="flex flex-wrap gap-x-5 gap-y-2">
            {LEGAL_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="hover:text-white">
                {link.label}
              </Link>
            ))}
          </nav>
          <p>© 2026 STRIDE — dự án học tập, không phải cửa hàng thật và không liên kết với bất kỳ thương hiệu nào.</p>
        </div>
      </div>
    </footer>
  );
}
