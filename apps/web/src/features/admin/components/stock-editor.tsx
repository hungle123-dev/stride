import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { TextInput } from '@/components/forms/text-input.tsx'
import type { AdminSku } from '@/features/admin/api/admin-products-api.ts'
import { stockConflict, useSetStock } from '@/features/admin/api/use-inventory.ts'
import { useStockDraft } from '@/features/admin/hooks/use-stock-draft.ts'
import { useCan } from '@/features/auth/index.ts'
import { formErrorsFrom } from '@/utils/form-errors.ts'
import { parseInteger } from '@/utils/parse-integer.ts'

interface StockEditorProps {
  sku: AdminSku
  label: string
  hideLabel?: boolean
}

/** Tồn một size: sửa được nếu có quyền (FR-ADM-12), không thì chỉ xem. */
export function StockEditor(props: StockEditorProps) {
  const canEdit = useCan('stock:edit')
  if (canEdit) return <StockForm {...props} />
  return (
    <p className="text-sm">
      {props.label}: <strong className="font-medium">{props.sku.stock}</strong>
    </p>
  )
}

/** Sửa tồn (WEB-15, FR-ADM-03): gửi kèm `version` đang thấy; cũ thì hiện số mới. */
function StockForm({ sku, label, hideLabel = false }: StockEditorProps) {
  const { value, setValue, notice, submit, saving, draft, temporary, discard, conflict } =
    useStockForm(sku)
  const id = useId()
  return (
    <form
      noValidate
      onSubmit={submit}
      // Trong bảng, giữ ô nhập và nút Lưu trên một hàng
      className={`flex flex-wrap items-center gap-x-2 ${hideLabel ? 'min-w-44' : ''}`}
    >
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'w-28 text-sm'}>
        {label}
      </label>
      <TextInput
        look="inline"
        id={id}
        type="text"
        inputMode="numeric"
        value={value}
        disabled={saving}
        onChange={(event) => setValue(event.target.value)}
        aria-invalid={notice?.tone === 'error' ? true : undefined}
        aria-describedby={notice ? `${id}-notice` : undefined}
        className="w-24"
      />
      <Button
        type="submit"
        variant="secondary"
        size="sm"
        aria-label={`Lưu ${label.toLowerCase()}`}
        disabled={saving || !draft || conflict}
      >
        {saving ? 'Đang lưu…' : 'Lưu'}
      </Button>
      {draft && !saving && (
        <Button variant="link" aria-label={`Bỏ thay đổi ${label.toLowerCase()}`} onClick={discard}>
          Hoàn tác
        </Button>
      )}
      <div className="w-full">
        {draft && !notice && (
          <p className="text-xs text-warning">
            {temporary
              ? 'Chưa lưu. Rời trang sẽ mất thay đổi.'
              : 'Chưa lưu · Giữ nháp trong tab này'}
          </p>
        )}
        <NoticeText id={`${id}-notice`} notice={notice} />
      </div>
    </form>
  )
}

function useStockForm(sku: AdminSku) {
  const save = useSetStock()
  const { draft, temporary, update } = useStockDraft(sku)
  const [result, setResult] = useState<Pick<AdminSku, 'stock' | 'version'> | null>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const current = result && result.version > sku.version ? result : sku
  const conflict = draft !== null && draft.version !== current.version

  const setValue = (value: string) => {
    setNotice(null)
    update(value === String(current.stock) ? null : { value, version: current.version })
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!draft || conflict || save.isPending) return
    const stock = parseInteger(draft.value)
    if (stock < 0 || stock > 100_000) {
      setNotice({ tone: 'error', text: 'Nhập số nguyên từ 0 đến 100.000.' })
      return
    }
    try {
      const saved = await save.mutateAsync({ sku: { ...sku, version: draft.version }, stock })
      setResult(saved)
      update(null)
      setNotice({ tone: 'success', text: 'Đã lưu.' })
    } catch (error) {
      const latest = stockConflict(error)
      if (latest) {
        setResult(latest)
        return
      }
      setNotice(stockError(error))
    }
  }

  const warning: Notice = conflict
    ? {
        tone: 'error',
        text: `Tồn vừa đổi thành ${current.stock}. Bạn đã nhập ${draft.value || 'ô trống'}. Nhập lại để xác nhận hoặc hoàn tác.`,
      }
    : notice?.tone === 'success' && result?.version !== current.version
      ? null
      : notice

  return {
    value: draft && !conflict ? draft.value : String(current.stock),
    draft,
    temporary,
    discard: () => setValue(String(current.stock)),
    conflict,
    setValue,
    notice: warning,
    submit,
    saving: save.isPending,
  }
}

function stockError(error: unknown): Notice {
  const errors = formErrorsFrom(error)
  return { tone: 'error', text: errors.fields['stock'] ?? errors.form ?? 'Không lưu được tồn kho.' }
}
