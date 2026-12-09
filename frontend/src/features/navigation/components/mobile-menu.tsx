"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { categoryHref } from "@/features/catalog/category-url";
import type { CategoryNode } from "@/features/catalog/types";
import { ChevronIcon, CloseIcon, MenuIcon } from "@/shared/ui/icons";

/** NAV-06: hamburger panel that drills down one level at a time, with a back button. */
export function MobileMenu({ tree }: { tree: CategoryNode[] }) {
  const [open, setOpen] = useState(false);
  const [trail, setTrail] = useState<CategoryNode[]>([]);

  const current = trail.at(-1);
  const items = current ? current.children : tree;

  function close() {
    setOpen(false);
    setTrail([]);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button type="button" aria-label="Mở menu" className="p-2" onClick={() => setOpen(true)}>
        <MenuIcon />
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-50 flex flex-col bg-white">
          <div className="flex h-14 items-center justify-between border-b border-neutral-200 px-4">
            {current ? (
              <button
                type="button"
                className="flex items-center gap-1 text-sm font-bold uppercase"
                onClick={() => setTrail((t) => t.slice(0, -1))}
              >
                <ChevronIcon direction="left" /> Quay lại
              </button>
            ) : (
              <span className="text-lg font-black tracking-tight">STRIDE</span>
            )}
            <button type="button" aria-label="Đóng menu" className="p-2" onClick={close}>
              <CloseIcon />
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto">
            {current && (
              <Link
                href={categoryHref(current)}
                onClick={close}
                className="block border-b border-neutral-200 px-5 py-4 text-xl font-black uppercase"
              >
                {current.name}
              </Link>
            )}
            <ul>
              {items.map((item) => (
                <li key={item.id} className="border-b border-neutral-100">
                  {item.children.length > 0 ? (
                    <button
                      type="button"
                      className="flex w-full items-center justify-between px-5 py-4 text-base font-semibold uppercase"
                      onClick={() => setTrail((t) => [...t, item])}
                    >
                      {item.name} <ChevronIcon />
                    </button>
                  ) : (
                    <Link href={categoryHref(item)} onClick={close} className="block px-5 py-4 text-base">
                      {item.name}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </div>
      )}
    </div>
  );
}
