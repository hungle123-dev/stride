import { Card } from '@/components/display/card.tsx'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { TaxonomyForm, useTaxonomy, type TaxonomyKind } from '@/features/admin/index.ts'

/** `/admin/danh-muc` (FR-ADM-15): danh mục hai cấp và môn thể thao. */
export function AdminTaxonomyPage() {
  return (
    <section className="space-y-6">
      <title>Danh mục | Quản trị Stride</title>
      <PageHeading
        title="Danh mục và môn"
        subtitle="Ẩn chỉ gỡ khỏi menu và bộ lọc; sản phẩm vẫn bán."
      />
      <TaxonomySection kind="categories" title="Danh mục" />
      <TaxonomySection kind="sports" title="Môn thể thao" />
    </section>
  )
}

function TaxonomySection({ kind, title }: { kind: TaxonomyKind; title: string }) {
  const entries = useTaxonomy(kind)
  if (entries.isPending) return <LoadingMessage />
  if (entries.isError) return <ErrorMessage what={title.toLowerCase()} error={entries.error} />

  const roots = kind === 'categories' ? entries.data.filter((e) => e.parentId === null) : undefined
  // Mục con đứng ngay sau cha, như ngoài menu
  const ordered = roots
    ? roots.flatMap((root) => [root, ...entries.data.filter((e) => e.parentId === root.id)])
    : entries.data
  return (
    <Card>
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {ordered.map((entry) => (
        // Lưu xong dữ liệu đổi thì dựng lại form với giá trị mới
        <TaxonomyForm
          key={`${entry.id}-${entry.name}-${entry.position}-${entry.parentId}`}
          kind={kind}
          entry={entry}
          {...(roots && { parents: roots })}
        />
      ))}
      <TaxonomyForm kind={kind} {...(roots && { parents: roots })} />
    </Card>
  )
}
