import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { NoticeText } from '@/components/feedback/notice-text.tsx'
import { Select } from '@/components/forms/select.tsx'
import { Textarea } from '@/components/forms/textarea.tsx'
import type { NewReturn, ReturnLine } from '@/features/orders/api/returns-api.ts'
import type { useRequestReturn } from '@/features/orders/api/use-returns.ts'
import { readText } from '@/utils/form-data.ts'
import { messageFor } from '@/utils/message-for.ts'
import { BankAccountFields } from './bank-account-fields.tsx'

const REASON_MAX = 500
const ERRORS = { RETURN_NOT_ALLOWED: 'Đơn này không còn đổi trả được.' }

export const returnErrorMessage = (error: unknown) =>
  messageFor(error, ERRORS, 'Không gửi được, hãy thử lại.')

function readRequest(data: FormData, lines: ReturnLine[], needsBank: boolean): NewReturn {
  const items = lines
    .map(({ skuId }) => ({ skuId, quantity: Number(readText(data, skuId)) }))
    .filter((line) => line.quantity > 0)
  const request = { reason: readText(data, 'reason'), items }
  if (!needsBank) return request
  const bank = readText(data, 'bank')
  const number = readText(data, 'number')
  return { ...request, bankAccount: { bank, number, holder: readText(data, 'holder') } }
}

export function ReturnForm({
  send,
  lines,
  needsBank,
  onClose,
}: {
  send: ReturnType<typeof useRequestReturn>
  /** Đơn COD: phải cho tài khoản nhận tiền */
  needsBank: boolean
  /** Món còn trả được, `quantity` là số tối đa. */
  lines: (ReturnLine & { name: string })[]
  onClose: () => void
}) {
  const [empty, setEmpty] = useState(false)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const request = readRequest(new FormData(event.currentTarget), lines, needsBank)
    setEmpty(request.items.length === 0)
    if (request.items.length > 0) send.mutate(request, { onSuccess: onClose })
  }
  const error = empty
    ? 'Chọn số lượng ít nhất một món.'
    : send.isError
      ? returnErrorMessage(send.error)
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
      {needsBank && <BankAccountFields />}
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
