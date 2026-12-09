import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getCategoryTree } from "@/features/catalog/api";
import { findCategoryTrail } from "@/features/catalog/category-url";
import { CategoryHeader } from "@/features/catalog/components/category-header";

export default function CategoryPage({ params }: PageProps<"/[category]">) {
  return (
    <div className="mx-auto max-w-7xl px-6 py-12">
      <Suspense fallback={<p className="text-sm text-neutral-500">Đang tải…</p>}>
        <CategoryContent params={params} />
      </Suspense>
    </div>
  );
}

async function CategoryContent({ params }: Pick<PageProps<"/[category]">, "params">) {
  const { category } = await params;
  const trail = findCategoryTrail(await getCategoryTree(), decodeURIComponent(category));
  if (!trail) notFound();
  return <CategoryHeader trail={trail} />;
}
