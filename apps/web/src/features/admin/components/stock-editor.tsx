import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { INLINE_FIELD_CLASS } from '@/components/forms/field-class.ts'
import type { AdminSku } from '@/features/admin/api/admin-products-api.ts'
import { stockConflict, useSetStock } from '@/features/admin/api/use-inventory.ts'
import { formErrorsFrom } from '@/utils/form-errors.ts'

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
  const { value, setValue, notice, submit, saving } = useStockForm(sku)
  const id = useId()
  return (
    <form noValidate onSubmit={submit} className="flex flex-wrap items-center gap-x-2">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'w-28 text-sm'}>
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={0}
        max={100_000}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-invalid={notice?.tone === 'error' ? true : undefined}
        aria-describedby={notice ? `${id}-notice` : undefined}
        className={`${INLINE_FIELD_CLASS} w-24`}
      />
      <Button
        type="submit"
        variant="secondary"
        size="sm"
        aria-label={`Lưu ${label.toLowerCase()}`}
        disabled={saving}
      >
        Lưu
      </Button>
      <div className="w-full">
        <NoticeText id={`${id}-notice`} notice={notice} />
      </div>
    </form>
  )
}

/** Giá trị trong ô và kết quả lưu. Bị 409 thì ô nhận luôn số mới, nhân viên chỉ việc kiểm rồi lưu lại. */
function useStockForm(sku: AdminSku) {
  const save = useSetStock()
  const [value, setValue] = useState(String(sku.stock))
  const [notice, setNotice] = useState<Notice>(null)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      // Ô trống gửi NaN để API báo lỗi ở ô `stock`, không lặng lẽ thành 0
      const saved = await save.mutateAsync({
        sku,
        stock: value === '' ? Number.NaN : Number(value),
      })
      setValue(String(saved.stock))
      setNotice({ tone: 'success', text: 'Đã lưu.' })
    } catch (error) {
      const current = stockConflict(error)
      if (current) setValue(String(current.stock))
      setNotice(noticeFor(error))
    }
  }

  return { value, setValue, notice, submit, saving: save.isPending }
}

function noticeFor(error: unknown): Notice {
  const current = stockConflict(error)
  if (current) {
    return {
      tone: 'error',
      text: `Tồn vừa đổi thành ${current.stock} (người khác sửa hoặc có đơn mới). Kiểm tra rồi lưu lại.`,
    }
  }
  const errors = formErrorsFrom(error)
  return { tone: 'error', text: errors.fields['stock'] ?? errors.form ?? 'Không lưu được tồn kho.' }
}
