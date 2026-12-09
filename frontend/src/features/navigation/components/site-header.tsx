import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getCategoryTree } from "@/features/catalog/api";
import type { CategoryNode } from "@/features/catalog/types";
import { ROUTES } from "@/shared/config/routes";
import { BagIcon, HeartIcon, SearchIcon, UserIcon } from "@/shared/ui/icons";
import { UTILITY_LINKS } from "../content";
import { MegaMenu } from "./mega-menu";
import { MobileMenu } from "./mobile-menu";

export function SiteHeader() {
  return (
    <header className="relative z-30 border-b border-neutral-200 bg-white">
      {/* NAV-02 */}
      <nav aria-label="Tiện ích" className="hidden justify-end gap-5 px-8 pt-2 text-xs text-neutral-700 lg:flex">
        {UTILITY_LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="hover:underline">
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="flex h-16 items-stretch gap-4 px-4 lg:px-8">
        <Suspense fallback={<div className="w-10 lg:hidden" />}>
          <MobileNav />
        </Suspense>
        <Link
          href={ROUTES.home}
          className="flex items-center text-2xl font-black tracking-tighter"
          aria-label="STRIDE — trang chủ"
        >
          STRIDE
        </Link>
        <nav aria-label="Danh mục chính" className="flex flex-1 justify-center">
          <Suspense fallback={<MenuSkeleton />}>
            <DesktopNav />
          </Suspense>
        </nav>
        {/* NAV-07 */}
        <div className="flex items-center gap-1 lg:gap-3">
          <Link href={ROUTES.search} aria-label="Tìm kiếm" className="p-2">
            <SearchIcon />
          </Link>
          <Link href={ROUTES.account} aria-label="Tài khoản" className="hidden p-2 sm:block">
            <UserIcon />
          </Link>
          <Link href={ROUTES.wishlist} aria-label="Danh sách yêu thích" className="p-2">
            <HeartIcon />
          </Link>
          <Link href={ROUTES.cart} aria-label="Giỏ hàng, 0 sản phẩm" className="relative p-2">
            <BagIcon />
            <span className="absolute top-0.5 right-0 h-4 min-w-4 rounded-full bg-black px-1 text-center text-[10px] leading-4 font-bold text-white">
              0
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}

/** Menu data is fetched per request (cached for minutes), so the page shell never waits on the API at build time. */
async function loadTree(): Promise<CategoryNode[]> {
  await connection();
  try {
    return await getCategoryTree();
  } catch (error) {
    // A broken menu must not break the page: show the shell without categories (NFR-04).
    console.error("Category tree unavailable", error);
    return [];
  }
}

async function DesktopNav() {
  return <MegaMenu tree={await loadTree()} />;
}

async function MobileNav() {
  return <MobileMenu tree={await loadTree()} />;
}

function MenuSkeleton() {
  return (
    <div className="hidden items-center gap-6 lg:flex" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className="h-3 w-16 bg-neutral-200" />
      ))}
    </div>
  );
}
