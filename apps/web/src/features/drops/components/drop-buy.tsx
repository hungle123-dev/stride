import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { Button } from '@/components/actions/button.tsx'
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
import { browser } from '@/lib/browser.ts'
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
        <BuyForm drop={drop} list={list} />
      )}
    </section>
  )
}

function BuyForm({ drop, list }: { drop: Drop; list: DropList }) {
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
  return <SignedInForm drop={drop} list={list} />
}

function SignedInForm({ drop, list }: { drop: Drop; list: DropList }) {
  const addresses = useAddresses()
  const [skuId, setSkuId] = useState<string | null>(null)
  const [chosenAddress, setAddress] = useState<string | null>(null)
  const [shippingMethod, setShipping] = useState<ShippingMethod>('STANDARD')
  const addressId =
    chosenAddress ?? (addresses.data?.find((a) => a.isDefault) ?? addresses.data?.[0])?.id ?? null
  const fee = list.shippingOptions.find((option) => option.method === shippingMethod)?.fee ?? 0
  const total = (drop.colorway.salePrice ?? drop.colorway.price) + fee
  const size = drop.sizes.find((s) => s.skuId === skuId && s.available)

  if (!addresses.data) return null
  return (
    <div className="space-y-4">
      <SizeGrid
        sizes={drop.sizes.map(({ available, ...rest }) => ({
          ...rest,
          stockStatus: available ? 'IN_STOCK' : 'OUT_OF_STOCK',
        }))}
        selected={size?.skuId ?? null}
        onSelect={setSkuId}
      />
      <AddressPicker addresses={addresses.data} selected={addressId} onSelect={setAddress} />
      <ShippingPicker
        options={list.shippingOptions}
        selected={shippingMethod}
        onSelect={setShipping}
      />
      <p className="flex justify-between font-semibold">
        <span>Tổng cộng (gồm phí giao {formatVnd(fee)})</span>
        <span>{formatVnd(total)}</span>
      </p>
      {/* key: đổi lựa chọn là một lần mua khác, nên Idempotency-Key và câu báo cũng mới */}
      <BuyButton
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

type Choice = Omit<Parameters<ReturnType<typeof useBuyDrop>['mutate']>[0], 'idempotencyKey'>

function BuyButton({ purchase }: { purchase: Choice | null }) {
  const buy = useBuyDrop()
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const submit = () => {
    if (!purchase) return
    buy.mutate(
      { ...purchase, idempotencyKey },
      {
        onSuccess: ({ code, paymentUrl }) =>
          browser.assign(paymentUrl ?? `/tai-khoan/don-hang/${code}`),
      },
    )
  }
  return (
    <>
      <Button size="block" onClick={submit} disabled={!purchase || buy.isPending || buy.isSuccess}>
        {buy.isSuccess ? 'Đang chuyển sang VNPay…' : purchase ? 'Mua ngay' : 'Chọn size và địa chỉ'}
      </Button>
      <p className="text-sm text-neutral-500">
        Trả bằng VNPay trong 15 phút, quá hạn thì mất suất.
      </p>
      <NoticeText
        notice={buy.isError ? { tone: 'error', text: dropErrorMessage(buy.error) } : null}
      />
    </>
  )
}
