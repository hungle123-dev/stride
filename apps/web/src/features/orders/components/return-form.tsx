import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { NoticeText } from '@/components/feedback/notice-text.tsx'
import { Select } from '@/components/forms/select.tsx'
import { Textarea } from '@/components/forms/textarea.tsx'
import type { ReturnLine } from '@/features/orders/api/returns-api.ts'
import { useRequestReturn } from '@/features/orders/api/use-returns.ts'
import { readText } from '@/utils/form-data.ts'
import { messageFor } from '@/utils/message-for.ts'

const REASON_MAX = 500
const ERRORS = { RETURN_NOT_ALLOWED: 'Đơn này không còn đổi trả được.' }

export function ReturnForm({
  code,
  lines,
  onClose,
}: {
  code: string
  /** Món còn trả được, `quantity` là số tối đa. */
  lines: (ReturnLine & { name: string })[]
  onClose: () => void
}) {
  const send = useRequestReturn(code)
  const [empty, setEmpty] = useState(false)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const items = lines
      .map(({ skuId }) => ({ skuId, quantity: Number(readText(data, skuId)) }))
      .filter((line) => line.quantity > 0)
    setEmpty(items.length === 0)
    if (items.length === 0) return
    send.mutate({ reason: readText(data, 'reason'), items }, { onSuccess: onClose })
  }
  const error = empty
    ? 'Chọn số lượng ít nhất một món.'
    : send.isError
      ? messageFor(send.error, ERRORS, 'Không gửi được, hãy thử lại.')
      : null
  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border-[1.5px] border-ink p-6">
      {lines.map((line) => (
        <Select key={line.skuId} label={`Số lượng trả: ${line.name}`} name={line.skuId}>
          {Array.from({ length: line.quantity + 1 }, (_, n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </Select>
      ))}
      <Textarea label="Lý do" name="reason" required maxLength={REASON_MAX} rows={3} />
      <NoticeText notice={error === null ? null : { tone: 'error', text: error }} />
      <div className="flex gap-3">
        <Button type="submit" disabled={send.isPending}>
          {send.isPending ? 'Đang gửi…' : 'Gửi yêu cầu'}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Đóng
        </Button>
      </div>
    </form>
  )
}
