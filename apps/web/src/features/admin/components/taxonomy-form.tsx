import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Tag } from '@/components/display/tag.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { Select } from '@/components/forms/select.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import type {
  TaxonomyEntry,
  TaxonomyInput,
  TaxonomyKind,
} from '@/features/admin/api/admin-taxonomy-api.ts'
import { useSaveTaxonomy } from '@/features/admin/api/use-taxonomy.ts'
import { readText } from '@/utils/form-data.ts'
import { formErrorsFrom } from '@/utils/form-errors.ts'

interface TaxonomyFormProps {
  kind: TaxonomyKind
  /** Không có thì là form thêm mới. */
  entry?: TaxonomyEntry
  /** Danh mục cấp một để chọn làm cha; chỉ danh mục mới có. */
  parents?: TaxonomyEntry[]
}

function useTaxonomySave(kind: TaxonomyKind, entry: TaxonomyEntry | undefined) {
  const save = useSaveTaxonomy(kind)
  const [notice, setNotice] = useState<Notice>(null)

  const send = async (input: TaxonomyInput, form?: HTMLFormElement) => {
    setNotice(null)
    try {
      await save.mutateAsync({ ...input, ...(entry && { id: entry.id }) })
      if (entry === undefined) form?.reset()
      setNotice({ tone: 'success', text: 'Đã lưu.' })
    } catch (error) {
      const { fields, form: message } = formErrorsFrom(error)
      const text = fields['name'] ?? fields['parentId'] ?? message ?? 'Không lưu được.'
      setNotice({ tone: 'error', text })
    }
  }
  return { send, notice, saving: save.isPending }
}

/** Một dòng danh mục hoặc môn: tên, thứ tự, mục cha, ẩn hay hiện (FR-ADM-15). */
export function TaxonomyForm({ kind, entry, parents }: TaxonomyFormProps) {
  const { send, saving, notice } = useTaxonomySave(kind, entry)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const input: TaxonomyInput = {
      name: readText(data, 'name'),
      position: Number(readText(data, 'position')),
      ...(parents && { parentId: readText(data, 'parentId') || null }),
    }
    void send(input, form)
  }

  const label = entry ? entry.name : 'mục mới'
  return (
    <form
      aria-label={entry ? `Sửa ${entry.name}` : 'Thêm mới'}
      onSubmit={submit}
      className="flex flex-wrap items-end gap-3 border-t border-neutral-200 py-3"
    >
      <div className="min-w-40 flex-1">
        <TextField label="Tên" name="name" required maxLength={100} defaultValue={entry?.name} />
      </div>
      <div className="w-24">
        <TextField
          label="Thứ tự"
          name="position"
          type="number"
          min={0}
          max={1000}
          defaultValue={entry?.position ?? 0}
        />
      </div>
      {parents && <ParentSelect parents={parents} entry={entry} />}
      <Button type="submit" variant="secondary" size="sm" disabled={saving}>
        {entry ? 'Lưu' : 'Thêm'}
      </Button>
      {entry && (
        <>
          <Button
            variant="link"
            disabled={saving}
            aria-label={`${entry.isActive ? 'Ẩn' : 'Hiện'} ${label}`}
            onClick={() => void send({ isActive: !entry.isActive })}
          >
            {entry.isActive ? 'Ẩn' : 'Hiện'}
          </Button>
          <span className="text-sm text-neutral-500">{entry.productCount} sản phẩm</span>
          {!entry.isActive && <Tag tone="plain">Đang ẩn</Tag>}
        </>
      )}
      <div className="w-full">
        <NoticeText notice={notice} />
      </div>
    </form>
  )
}

function ParentSelect({
  parents,
  entry,
}: {
  parents: TaxonomyEntry[]
  entry: TaxonomyEntry | undefined
}) {
  return (
    <div className="w-44">
      <Select label="Thuộc" name="parentId" defaultValue={entry?.parentId ?? ''}>
        <option value="">Cấp một</option>
        {parents
          .filter((parent) => parent.id !== entry?.id)
          .map((parent) => (
            <option key={parent.id} value={parent.id}>
              {parent.name}
            </option>
          ))}
      </Select>
    </div>
  )
}
