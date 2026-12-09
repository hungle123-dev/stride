import Link from "next/link";
import { categoryHref } from "@/features/catalog/category-url";
import type { CategoryNode } from "@/features/catalog/types";

/** NAV-03 / NAV-04: desktop main menu; hovering or focusing a top item opens its panel. */
export function MegaMenu({ tree }: { tree: CategoryNode[] }) {
  return (
    <ul className="hidden h-full items-stretch gap-1 lg:flex">
      {tree.map((root) => (
        <li key={root.id} className="group flex items-stretch">
          <Link
            href={categoryHref(root)}
            className="flex items-center border-b-4 border-transparent px-3 text-sm font-bold tracking-wide uppercase group-focus-within:border-black group-hover:border-black"
          >
            {root.name}
          </Link>
          {root.children.length > 0 && (
            <div className="invisible absolute top-full right-0 left-0 z-40 border-t border-neutral-200 bg-white opacity-0 shadow-lg transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
              <MegaPanel root={root} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function MegaPanel({ root }: { root: CategoryNode }) {
  const hasThirdLevel = root.children.some((child) => child.children.length > 0);
  if (!hasThirdLevel) {
    return (
      <div className="mx-auto max-w-7xl px-8 py-8">
        <ul className="columns-3 gap-10 space-y-2">
          {root.children.map((child) => (
            <li key={child.id}>
              <Link href={categoryHref(child)} className="text-sm hover:underline">
                {child.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className="mx-auto grid max-w-7xl grid-cols-4 gap-10 px-8 py-8">
      {root.children.map((column) => (
        <div key={column.id}>
          <Link href={categoryHref(column)} className="mb-3 block text-sm font-bold uppercase hover:underline">
            {column.name}
          </Link>
          <ul className="space-y-2">
            {column.children.map((item) => (
              <li key={item.id}>
                <Link href={categoryHref(item)} className="text-sm text-neutral-700 hover:text-black hover:underline">
                  {item.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
