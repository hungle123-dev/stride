import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { Select } from '@/components/forms/select.tsx'
import { Switch } from '@/components/forms/switch.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { Sheet } from '@/components/overlays/sheet.tsx'
import type {
  TaxonomyEntry,
  TaxonomyInput,
  TaxonomyKind,
} from '@/features/admin/api/admin-taxonomy-api.ts'
import { useSaveTaxonomy } from '@/features/admin/api/use-taxonomy.ts'
import { readText } from '@/utils/form-data.ts'
import { formErrorsFrom } from '@/utils/form-errors.ts'
import { parseInteger } from '@/utils/parse-integer.ts'

interface TaxonomySheetProps {
  kind: TaxonomyKind
  title: string
  /** Không có thì là thêm mới. */
  entry: TaxonomyEntry | undefined
  /** Danh mục cấp một để chọn làm cha; chỉ danh mục mới có. */
  parents: TaxonomyEntry[] | undefined
  onClose: () => void
}

function readInput(data: FormData, props: TaxonomySheetProps): TaxonomyInput {
  return {
    name: readText(data, 'name'),
    position: parseInteger(readText(data, 'position')),
    ...(props.parents && { parentId: readText(data, 'parentId') || null }),
    ...(props.entry && { isActive: data.has('isActive') }),
  }
}

/** Thêm hoặc sửa một danh mục, một môn (FR-ADM-15). */
export function TaxonomySheet(props: TaxonomySheetProps) {
  const { kind, title, entry, parents, onClose } = props
  const save = useSaveTaxonomy(kind)
  const [error, setError] = useState<string>()

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const input = readInput(new FormData(event.currentTarget), props)
    try {
      await save.mutateAsync({ ...input, ...(entry && { id: entry.id }) })
      onClose()
    } catch (failure) {
      const { fields, form } = formErrorsFrom(failure)
      setError(fields['name'] ?? fields['parentId'] ?? form ?? 'Không lưu được.')
    }
  }

  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        <Button type="submit" form="taxonomy-form" className="w-full" disabled={save.isPending}>
          {entry ? 'Lưu thay đổi' : 'Thêm'}
        </Button>
      }
    >
      <form id="taxonomy-form" onSubmit={submit} className="space-y-5 py-5">
        <FormAlert message={error} />
        <TextField label="Tên" name="name" required maxLength={100} defaultValue={entry?.name} />
        {parents && <ParentSelect parents={parents} entry={entry} />}
        <TextField
          label="Thứ tự"
          name="position"
          type="text"
          inputMode="numeric"
          hint="Số nhỏ đứng trước."
          defaultValue={entry?.position ?? 0}
        />
        {entry && (
          <Switch name="isActive" defaultChecked={entry.isActive}>
            Hiện trên menu và bộ lọc
          </Switch>
        )}
      </form>
    </Sheet>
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
  )
}
