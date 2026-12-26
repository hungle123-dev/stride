import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Tag } from '@/components/display/tag.tsx'
import { TextInput } from '@/components/forms/text-input.tsx'
import { DEFAULT_THRESHOLD } from '@/features/admin/api/admin-inventory-api.ts'
import type { AdminColorway } from '@/features/admin/api/admin-products-api.ts'
import type { useColorwayMutations } from '@/features/admin/api/use-admin-products.ts'
import { formErrorsFrom } from '@/utils/form-errors.ts'
import { sizeLabel } from '@/utils/size-label.ts'
import { StockEditor } from './stock-editor.tsx'

interface SizeListProps {
  colorway: AdminColorway
  save: ReturnType<typeof useColorwayMutations>
}

/** Tồn kho từng size của một phối màu và ô thêm size (WEB-15). */
export function SizeList({ colorway, save }: SizeListProps) {
  return (
    <div className="space-y-2">
      <ul
        aria-label={`Size của ${colorway.styleCode}`}
        className="divide-y divide-neutral-200 rounded-xl border border-neutral-200"
      >
        {colorway.skus.map((sku) => (
          <li key={sku.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
            <StockEditor sku={sku} label={`Tồn ${sizeLabel(sku.size, 'size ')}`} />
            {sku.isActive ? <StockWarning stock={sku.stock} /> : <Tag tone="plain">Đang ẩn</Tag>}
            <Button
              variant="link"
              aria-label={`${sku.isActive ? 'Ẩn' : 'Hiện'} ${sizeLabel(sku.size, 'size ')}`}
              disabled={save.updateSku.isPending}
              onClick={() => save.updateSku.mutate({ id: sku.id, isActive: !sku.isActive })}
            >
              {sku.isActive ? 'Ẩn' : 'Hiện'}
            </Button>
          </li>
        ))}
      </ul>
      {save.updateSku.isError && (
        <p role="alert" className="text-sm text-danger">
          {formErrorsFrom(save.updateSku.error).form ?? 'Không đổi được trạng thái size.'}
        </p>
      )}
      <AddSizeForm colorway={colorway} save={save} />
    </div>
  )
}

/** Chữ nhắc cạnh ô tồn, cùng ngưỡng với trang "Sắp hết hàng". */
function StockWarning({ stock }: { stock: number }) {
  if (stock > DEFAULT_THRESHOLD) return null
  const [text, color] = stock === 0 ? ['Hết', 'text-danger'] : ['Sắp hết', 'text-accent']
  return <span className={`text-xs font-medium ${color}`}>{text}</span>
}

function AddSizeForm({ colorway, save }: SizeListProps) {
  const [size, setSize] = useState('')
  const [error, setError] = useState<string | null>(null)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      await save.createSku.mutateAsync({ colorwayId: colorway.id, size: size.trim() })
      setError(null)
      setSize('')
    } catch (caught) {
      const errors = formErrorsFrom(caught)
      setError(errors.fields['size'] ?? errors.form ?? 'Không thêm được size.')
    }
  }
  const inputId = `size-${colorway.id}`
  return (
    <>
      <form onSubmit={submit} className="flex items-center gap-2">
        <label htmlFor={inputId} className="text-sm">
          Thêm size
        </label>
        <TextInput
          look="inline"
          id={inputId}
          name="size"
          value={size}
          onChange={(event) => setSize(event.target.value)}
          placeholder="42, 42.5, M, ONE_SIZE"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className="min-w-0 max-w-44 flex-1"
        />
        <Button type="submit" variant="secondary" size="sm" disabled={save.createSku.isPending}>
          Thêm
        </Button>
      </form>
      {error && (
        <p id={`${inputId}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </>
  )
}
