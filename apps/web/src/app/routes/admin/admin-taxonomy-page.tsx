import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '@/components/actions/button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { LinkTabs } from '@/components/navigation/link-tabs.tsx'
import {
  TaxonomySheet,
  TaxonomyTable,
  useTaxonomy,
  type TaxonomyEntry,
} from '@/features/admin/index.ts'

const KINDS = {
  categories: { tab: 'Danh mục', noun: 'danh mục', to: '/admin/danh-muc' },
  sports: { tab: 'Môn thể thao', noun: 'môn', to: '/admin/danh-muc?loai=mon' },
} as const

/** Mục con đứng ngay sau cha, như ngoài menu. */
function ordered(entries: TaxonomyEntry[], roots: TaxonomyEntry[]) {
  return roots.flatMap((root) => [root, ...entries.filter((e) => e.parentId === root.id)])
}

/** `/admin/danh-muc?loai` (FR-ADM-15): danh mục hai cấp và môn thể thao. */
export function AdminTaxonomyPage() {
  const [params] = useSearchParams()
  const kind = params.get('loai') === 'mon' ? 'sports' : 'categories'
  const { noun } = KINDS[kind]
  const entries = useTaxonomy(kind)
  /** `null` là đang đóng; `{}` là thêm mới. */
  const [editing, setEditing] = useState<{ kind: string; entry?: TaxonomyEntry } | null>(null)
  const roots = kind === 'categories' ? entries.data?.filter((e) => e.parentId === null) : undefined

  return (
    <section className="space-y-6">
      <title>Danh mục | Quản trị Stride</title>
      <PageHeading
        title="Danh mục và môn"
        subtitle="Ẩn chỉ gỡ khỏi menu và bộ lọc; sản phẩm vẫn bán."
      >
        <Button onClick={() => setEditing({ kind })}>
          <Icon name="plus" className="mr-2 size-4" />
          Thêm {noun}
        </Button>
      </PageHeading>
      <LinkTabs
        label="Loại"
        tabs={Object.entries(KINDS).map(([key, { tab, to }]) => ({
          label: tab,
          to,
          current: key === kind,
        }))}
      />
      {entries.isPending ? (
        <LoadingMessage />
      ) : entries.isLoadingError ? (
        <ErrorMessage what={noun} error={entries.error} />
      ) : (
        <TaxonomyTable
          entries={roots ? ordered(entries.data, roots) : entries.data}
          onEdit={(entry) => setEditing({ kind, entry })}
        />
      )}
      {editing?.kind === kind && (
        <TaxonomySheet
          kind={kind}
          title={editing.entry ? `Sửa ${noun}` : `Thêm ${noun}`}
          entry={editing.entry}
          parents={roots}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  )
}
