import { useId, useState, type FormEvent } from 'react'
import { formErrorsFrom } from '../../shared/form-errors.ts'
import type { AdminSku } from './admin-products-api.ts'
import { stockConflict, useSetStock } from './use-inventory.ts'

type Note = { text: string; error: boolean } | null

function noteFor(error: unknown): Note {
  const current = stockConflict(error)
  if (current) {
    return {
      text: `Tồn vừa đổi thành ${current.stock} (người khác sửa hoặc có đơn mới). Kiểm tra rồi lưu lại.`,
      error: true,
    }
  }
  const errors = formErrorsFrom(error)
  return { text: errors.fields['stock'] ?? errors.form ?? 'Không lưu được tồn kho.', error: true }
}

/** Sửa tồn một size (WEB-15, FR-ADM-03): gửi kèm `version` đang thấy; cũ thì hiện số mới. */
export function StockEditor({
  sku,
  label,
  hideLabel = false,
}: {
  sku: AdminSku
  label: string
  hideLabel?: boolean
}) {
  const save = useSetStock()
  const [value, setValue] = useState(String(sku.stock))
  const [note, setNote] = useState<Note>(null)
  const id = useId()

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      // Ô trống gửi NaN để API báo lỗi ở ô `stock`, không lặng lẽ thành 0
      const saved = await save.mutateAsync({
        sku,
        stock: value === '' ? Number.NaN : Number(value),
      })
      setValue(String(saved.stock))
      setNote({ text: 'Đã lưu.', error: false })
    } catch (error) {
      const current = stockConflict(error)
      if (current) setValue(String(current.stock))
      setNote(noteFor(error))
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-sm'}>
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={0}
        max={100_000}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-invalid={note?.error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        className="w-24 rounded border border-neutral-300 px-2 py-1 text-sm aria-invalid:border-red-600"
      />
      <button
        type="submit"
        aria-label={`Lưu ${label.toLowerCase()}`}
        disabled={save.isPending}
        className="rounded border border-neutral-300 px-3 py-1 text-sm disabled:opacity-60"
      >
        Lưu
      </button>
      <p
        id={`${id}-note`}
        aria-live="polite"
        className={`w-full text-sm ${note?.error ? 'text-red-700' : 'text-green-800'}`}
      >
        {note?.text}
      </p>
    </form>
  )
}
