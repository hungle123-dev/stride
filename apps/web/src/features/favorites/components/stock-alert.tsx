import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/actions/button.tsx'
import { TextButton } from '@/components/actions/text-button.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { Select } from '@/components/forms/select.tsx'
import { loginPath, useSession } from '@/features/auth/index.ts'
import { useSubscribeStockAlert } from '@/features/favorites/api/stock-alert-api.ts'
import { messageFor } from '@/utils/message-for.ts'
import { sizeLabel } from '@/utils/size-label.ts'

const ERRORS = {
  STOCK_ALERTS_FULL: 'Bạn đang chờ báo hàng cho quá nhiều size. Hãy đợi email rồi đăng ký thêm.',
}

/** "Báo khi có hàng" cho các size đã hết (FR-NTF-05). Chưa đăng nhập thì sang đăng nhập. */
export function StockAlert({ sizes }: { sizes: { skuId: string; size: string }[] }) {
  const { user, isPending } = useSession()
  const subscribe = useSubscribeStockAlert()
  const [chosen, setChosen] = useState('')
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  // Đổi phối màu thì size đã chọn không còn trong danh sách: lấy size đầu
  const skuId = sizes.find((size) => size.skuId === chosen)?.skuId ?? sizes[0]?.skuId
  if (skuId === undefined) return null
  if (!open) {
    return (
      <TextButton tone="muted" onClick={() => setOpen(true)} className="min-h-11 underline">
        Size bạn cần đã hết? Báo khi có hàng
      </TextButton>
    )
  }

  const onClick = () => {
    if (user === null) void navigate(loginPath(location))
    else subscribe.mutate(skuId)
  }
  const notice: Notice =
    subscribe.isSuccess && subscribe.variables === skuId
      ? { tone: 'success', text: 'Đã ghi nhận. Stride sẽ gửi email khi có hàng.' }
      : subscribe.isError
        ? {
            tone: 'error',
            text: messageFor(subscribe.error, ERRORS, 'Chưa đăng ký được. Hãy thử lại.'),
          }
        : null
  return (
    <div className="space-y-2">
      <div className="flex items-end gap-3">
        <div className="flex-1">
          <Select
            autoFocus
            label="Size đã hết"
            value={skuId}
            onChange={(event) => setChosen(event.target.value)}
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
