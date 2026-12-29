import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/actions/button.tsx'
import { TextButton } from '@/components/actions/text-button.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { Select } from '@/components/forms/select.tsx'
import { loginPath, useSession } from '@/features/auth/index.ts'
import { isRestocked, useSubscribeStockAlert } from '@/features/favorites/api/stock-alert-api.ts'
import { messageFor } from '@/utils/message-for.ts'
import { sizeLabel } from '@/utils/size-label.ts'

const ERRORS = {
  STOCK_ALERTS_FULL: 'Bạn đang chờ báo hàng cho quá nhiều size. Hãy đợi email rồi đăng ký thêm.',
}

const success = (text: string): Notice => ({ tone: 'success', text })
// Ghi rõ size: nó đã rời danh sách nên ô chọn đang chỉ size khác
const restockedText = (size: string) =>
  `${sizeLabel(size, 'Size ')} vừa có hàng lại, bạn chọn và mua được ngay.`

function noticeOf(subscribe: ReturnType<typeof useSubscribeStockAlert>, skuId: string): Notice {
  const { variables } = subscribe
  if (isRestocked(subscribe.error)) return success(restockedText(variables?.size ?? ''))
  if (subscribe.isSuccess && variables?.skuId === skuId) {
    return success('Đã ghi nhận. Stride sẽ gửi email khi có hàng.')
  }
  if (!subscribe.isError) return null
  const text = messageFor(subscribe.error, ERRORS, 'Chưa đăng ký được. Hãy thử lại.')
  return { tone: 'error', text }
}

/** "Báo khi có hàng" cho các size đã hết (FR-NTF-05). Chưa đăng nhập thì sang đăng nhập. */
export function StockAlert({
  sizes,
  onRestocked,
}: {
  sizes: { skuId: string; size: string }[]
  onRestocked: () => void
}) {
  const { user, isPending } = useSession()
  const subscribe = useSubscribeStockAlert(onRestocked)
  const [chosen, setChosen] = useState('')
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  // Đổi phối màu thì size đã chọn không còn trong danh sách: lấy size đầu
  const skuId = sizes.find((size) => size.skuId === chosen)?.skuId ?? sizes[0]?.skuId
  // Size vừa có hàng lại thì rời danh sách sau khi tải lại: lời báo vẫn phải còn đó
  if (skuId === undefined) {
    return isRestocked(subscribe.error) ? (
      <NoticeText notice={success(restockedText(subscribe.variables?.size ?? ''))} />
    ) : null
  }
  if (!open) {
    return (
      <TextButton tone="muted" onClick={() => setOpen(true)} className="min-h-11 underline">
        Size bạn cần đã hết? Báo khi có hàng
      </TextButton>
    )
  }

  const onClick = () => {
    if (user === null) void navigate(loginPath(location))
    else subscribe.mutate({ skuId, size: sizes.find((s) => s.skuId === skuId)?.size ?? '' })
  }
  const notice = noticeOf(subscribe, skuId)
  return (
    <div className="space-y-2">
      <div className="flex items-end gap-3">
        <div className="flex-1">
          <Select
            autoFocus
            label="Size đã hết"
            value={skuId}
            onChange={(event) => {
              setChosen(event.target.value)
              subscribe.reset()
            }}
          >
            {sizes.map((size) => (
              <option key={size.skuId} value={size.skuId}>
                {sizeLabel(size.size, 'Size ')}
              </option>
            ))}
          </Select>
        </div>
        <Button variant="secondary" disabled={isPending || subscribe.isPending} onClick={onClick}>
          Báo khi có hàng
        </Button>
      </div>
      <NoticeText notice={notice} />
    </div>
  )
}
