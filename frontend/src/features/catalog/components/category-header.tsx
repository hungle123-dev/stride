import Link from "next/link";
import { ROUTES } from "@/shared/config/routes";
import { categoryHref } from "../category-url";
import type { CategoryNode } from "../types";

/** Breadcrumb + title of a category page (PLP-01). The product grid arrives in M2. */
export function CategoryHeader({ trail }: { trail: CategoryNode[] }) {
  const current = trail.at(-1)!;
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-xs text-neutral-600">
        <ol className="flex flex-wrap gap-2">
          <li>
            <Link href={ROUTES.home} className="hover:underline">
              Trang chủ
            </Link>
          </li>
          {trail.map((node) => (
            <li key={node.id} className="before:mr-2 before:content-['/']">
              <Link
                href={categoryHref(node)}
                className="hover:underline"
                aria-current={node === current ? "page" : undefined}
              >
                {node.name}
              </Link>
            </li>
          ))}
        </ol>
      </nav>
      <h1 className="mt-6 text-3xl font-black uppercase">{current.name}</h1>
      <p className="mt-4 text-neutral-700">Danh sách sản phẩm của danh mục này sẽ có ở mốc M2.</p>
    </>
  );
}
