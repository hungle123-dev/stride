import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { Button } from '@/components/actions/button.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { NoticeText } from '@/components/feedback/notice-text.tsx'
import { ChoiceTile } from '@/components/forms/choice-tile.tsx'
import { AddressPicker, useAddresses } from '@/features/account/index.ts'
import { loginPath, useSession } from '@/features/auth/index.ts'
import type { ShippingMethod } from '@/features/cart/index.ts'
import { SizeGrid } from '@/features/catalog/index.ts'
import type { Drop, DropList } from '@/features/drops/api/drops-api.ts'
import { useBuyDrop } from '@/features/drops/api/use-drops.ts'
import { useServerNow } from '@/features/drops/hooks/use-server-now.ts'
import { countdown } from '@/features/drops/utils/countdown.ts'
import { dropErrorMessage } from '@/features/drops/utils/drop-errors.ts'
import { SHIPPING_LABELS } from '@/features/orders/index.ts'
import { ApiError } from '@/lib/api-client.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

interface DropBuyProps {
  drop: Drop
  list: DropList
  /** Lúc trình duyệt nhận `list`, để tính giờ server */
  receivedAt: number
}

/** Khung mua của đợt mở bán ở trang sản phẩm (FR-DROP-03, 04). */
export function DropBuy({ drop, list, receivedAt }: DropBuyProps) {
  const now = useServerNow(list.now, receivedAt)
  const opensIn = Date.parse(drop.opensAt) - now
  // Giữ ở đây: size bán hết giữa chừng làm khung chọn dựng lại, nhưng kết quả lần bấm vẫn còn
  const buy = useBuyDrop()
  const { reset } = buy
  // Bấm Back từ VNPay, trình duyệt dựng lại trang từ bộ nhớ với nút đang khoá
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => event.persisted && reset()
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [reset])
  return (
    <section aria-label="Mở bán giới hạn" className="space-y-4 border-t border-neutral-200 pt-5">
      <h2 className="text-lg font-semibold">Mở bán giới hạn: mỗi tài khoản một sản phẩm</h2>
      {opensIn > 0 ? (
        <>
          <p role="timer" className="text-2xl font-semibold tabular-nums">
            Mở bán sau {countdown(opensIn)}
          </p>
          <p className="text-sm text-neutral-500">
            Đăng nhập và lưu sẵn địa chỉ giao hàng để mua kịp.{' '}
            <Link to="/tai-khoan/dia-chi" className="font-medium underline underline-offset-4">
              Sổ địa chỉ
            </Link>
          </p>
        </>
      ) : now >= Date.parse(drop.endsAt) ? (
        <p>Đợt mở bán đã đóng.</p>
      ) : (
        <BuyForm drop={drop} list={list} buy={buy} />
      )}
      <BuyResult buy={buy} />
    </section>
  )
}

type Buy = ReturnType<typeof useBuyDrop>

interface BuyFormProps {
  drop: Drop
  list: DropList
  buy: Buy
}

function BuyResult({ buy }: { buy: Buy }) {
  const bought = buy.error instanceof ApiError && buy.error.code === 'DROP_LIMIT'
  return (
    <>
      <NoticeText
        notice={buy.isError ? { tone: 'error', text: dropErrorMessage(buy.error) } : null}
      />
      {bought && (
        <Link to="/tai-khoan/don-hang" className="font-medium underline underline-offset-4">
          Xem đơn hàng
        </Link>
      )}
    </>
  )
}

function BuyForm({ drop, list, buy }: BuyFormProps) {
  const { user, isPending } = useSession()
  const location = useLocation()
  if (isPending) return null
  if (!drop.sizes.some((size) => size.available))
    return <p>Tạm hết. Suất chưa trả tiền sau 15 phút sẽ mở bán lại.</p>
  if (!user)
    return (
      <ButtonLink to={loginPath(location)} size="block">
        Đăng nhập để mua
      </ButtonLink>
    )
  return <SignedInForm drop={drop} list={list} buy={buy} />
}

/** Đổi lựa chọn là một lần mua khác: câu báo của lần trước không còn đúng. */
const afterReset =
  <T,>(buy: Buy, set: (value: T) => void) =>
  (value: T) => {
    buy.reset()
    set(value)
  }

function SignedInForm({ drop, list, buy }: BuyFormProps) {
  const addresses = useAddresses()
  const [skuId, setSkuId] = useState<string | null>(null)
  const [chosenAddress, setAddress] = useState<string | null>(null)
  const [shippingMethod, setShipping] = useState<ShippingMethod>('STANDARD')
  const addressId =
    chosenAddress ?? (addresses.data?.find((a) => a.isDefault) ?? addresses.data?.[0])?.id ?? null
  const fee = list.shippingOptions.find((option) => option.method === shippingMethod)?.fee ?? 0
  const total = (drop.colorway.salePrice ?? drop.colorway.price) + fee
  const size = drop.sizes.find((s) => s.skuId === skuId && s.available)

  if (addresses.isError && !addresses.data)
    return <ErrorMessage what="sổ địa chỉ" error={addresses.error} />
  if (!addresses.data) return null
  return (
    <div className="space-y-4">
      <SizeGrid
        sizes={drop.sizes.map(({ available, ...rest }) => ({
          ...rest,
          stockStatus: available ? 'IN_STOCK' : 'OUT_OF_STOCK',
        }))}
        selected={size?.skuId ?? null}
        onSelect={afterReset(buy, setSkuId)}
      />
      <AddressPicker
        addresses={addresses.data}
        selected={addressId}
        onSelect={afterReset(buy, setAddress)}
      />
      <ShippingPicker
        options={list.shippingOptions}
        selected={shippingMethod}
        onSelect={afterReset(buy, setShipping)}
      />
      <p className="flex justify-between font-semibold">
        <span>Tổng cộng (gồm phí giao {formatVnd(fee)})</span>
        <span>{formatVnd(total)}</span>
      </p>
      {/* key: đổi lựa chọn là một lần mua khác, nên Idempotency-Key cũng mới */}
      <BuyButton
        buy={buy}
        key={`${size?.skuId}|${addressId}|${shippingMethod}|${total}`}
        purchase={
          size && addressId
            ? {
                dropId: drop.id,
                skuId: size.skuId,
                addressId,
                shippingMethod,
                expectedTotal: total,
              }
            : null
        }
      />
    </div>
  )
}

interface ShippingPickerProps {
  options: DropList['shippingOptions']
  selected: ShippingMethod
  onSelect: (method: ShippingMethod) => void
}

function ShippingPicker({ options, selected, onSelect }: ShippingPickerProps) {
  return (
    <fieldset className="grid grid-cols-2 gap-2">
      <legend className="mb-3 font-medium">Cách giao</legend>
      {options.map((option) => (
        <ChoiceTile
          key={option.method}
          type="radio"
          look="box"
          name="drop-shipping"
          value={option.method}
          checked={option.method === selected}
          onChange={() => onSelect(option.method)}
        >
          {SHIPPING_LABELS[option.method]}
        </ChoiceTile>
      ))}
    </fieldset>
  )
}

type Choice = Omit<Parameters<Buy['mutate']>[0], 'idempotencyKey'>

function BuyButton({ purchase, buy }: { purchase: Choice | null; buy: Buy }) {
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const submit = () => {
    if (purchase) buy.mutate({ ...purchase, idempotencyKey })
  }
  return (
    <>
      <Button size="block" onClick={submit} disabled={!purchase || buy.isPending || buy.isSuccess}>
        {buy.isSuccess ? 'Đang chuyển sang VNPay…' : purchase ? 'Mua ngay' : 'Chọn size và địa chỉ'}
      </Button>
      <p className="text-sm text-neutral-500">
        Trả bằng VNPay trong 15 phút, quá hạn thì mất suất.
      </p>
    </>
  )
}
