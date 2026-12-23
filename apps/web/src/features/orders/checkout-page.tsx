import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router'
import { browser } from '../../shared/browser.ts'
import { readText } from '../../shared/form-data.ts'
import { formatVnd } from '../../shared/format-vnd.ts'
import { Button } from '../../shared/ui/button.tsx'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { LoadingMessage } from '../../shared/ui/loading-message.tsx'
import { NoticeText } from '../../shared/ui/notice-text.tsx'
import {
  AddressChoice,
  AddressForm,
  addressKeys,
  useAddresses,
  useAddressMutations,
  type Address,
} from '../account/index.ts'
import { cartKeys, OrderTotals, useCart, type Cart } from '../cart/index.ts'
import { checkoutErrorMessage } from './checkout-errors.ts'
import type { PlaceOrderInput } from './orders-api.ts'
import { PAYMENT_METHOD_LABELS } from './payment-labels.ts'
import { usePlaceOrder } from './use-orders.ts'

const NOTE_MAX = 500

/** Trang thanh toán (WEB-10): `/thanh-toan`. */
export function CheckoutPage() {
  const cart = useCart()
  const addresses = useAddresses()
  const place = usePlaceOrder()
  // Ở mức trang: lỗi thiếu hàng làm giỏ tải lại thành "chưa đặt được", câu báo vẫn phải còn
  const [error, setError] = useState<string | null>(null)

  // Đơn online: sang VNPay trả tiền; trang VNPay chuyển khách về chi tiết đơn (WEB-22)
  if (place.data?.paymentUrl) return <GoToVnpay url={place.data.paymentUrl} />
  // Đặt xong thì sang trang thành công trước khi giỏ (giờ đã rỗng) tải lại
  if (place.data) return <Navigate to={`/dat-hang-thanh-cong/${place.data.code}`} replace />
  if (cart.isError) return <ErrorMessage what="giỏ hàng" error={cart.error} />
  if (addresses.isError) return <ErrorMessage what="sổ địa chỉ" error={addresses.error} />
  if (cart.isPending || addresses.isPending) return <LoadingMessage />
  if (cart.data.items.length === 0) return <Navigate to="/gio-hang" replace />
  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <title>Thanh toán | Stride</title>
      <h1 className="text-2xl font-bold">Thanh toán</h1>
      {cart.data.canCheckout ? (
        <CheckoutBody
          cart={cart.data}
          addresses={addresses.data}
          place={place}
          error={error}
          setError={setError}
        />
      ) : (
        <p>
          {error ?? 'Giỏ có sản phẩm chưa đặt được.'}{' '}
          <Link to="/gio-hang" className="underline">
            Quay lại giỏ hàng
          </Link>
        </p>
      )}
    </section>
  )
}

interface BodyProps {
  cart: Cart
  addresses: Address[]
  place: ReturnType<typeof usePlaceOrder>
  error: string | null
  setError: (error: string | null) => void
}

function CheckoutBody({ cart, addresses, place, error, setError }: BodyProps) {
  // Một key cho cả lần thanh toán này: bấm lại hay thử lại sau lỗi mạng đều gửi đúng key đó
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const preferred = addresses.find((a) => a.isDefault) ?? addresses[0]
  const [addressId, setAddressId] = useState<string | null>(preferred?.id ?? null)
  const queryClient = useQueryClient()

  const submit = ({
    note,
    paymentMethod,
  }: {
    note: string
    paymentMethod: PlaceOrderInput['paymentMethod']
  }) => {
    if (addressId === null) {
      setError('Hãy chọn hoặc thêm địa chỉ giao hàng.')
      return
    }
    setError(null)
    const input = {
      addressId,
      expectedTotal: cart.total,
      paymentMethod,
      ...(note !== '' && { note }),
    }
    place.mutate(
      { input, idempotencyKey },
      {
        onError: (caught) => {
          setError(checkoutErrorMessage(caught, cart.items))
          // Giá, tồn kho hay địa chỉ vừa đổi: tải lại để khách thấy số mới rồi xác nhận
          void queryClient.invalidateQueries({ queryKey: cartKeys.all })
          void queryClient.invalidateQueries({ queryKey: addressKeys.all })
        },
      },
    )
  }

  return (
    <div className="grid gap-8 md:grid-cols-[3fr_2fr]">
      <AddressStep addresses={addresses} selected={addressId} onSelect={setAddressId} />
      <aside aria-label="Đơn hàng" className="space-y-4 bg-neutral-50 p-6">
        <ul className="space-y-2 text-sm">
          {cart.items.map((line) => (
            <li key={line.skuId} className="flex justify-between gap-4">
              <span>
                {line.productName} · {line.colorwayName} · Size {line.size} × {line.quantity}
              </span>
              <span>{formatVnd(line.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <OrderTotals subtotal={cart.subtotal} shippingFee={cart.shippingFee} total={cart.total} />
        <PlaceOrderForm busy={place.isPending} error={error} onSubmit={submit} />
      </aside>
    </div>
  )
}

/** Bước chọn địa chỉ giao: chọn trong sổ, hoặc thêm địa chỉ mới ngay tại trang. */
function AddressStep({
  addresses,
  selected,
  onSelect,
}: {
  addresses: Address[]
  selected: string | null
  onSelect: (id: string) => void
}) {
  const [adding, setAdding] = useState(addresses.length === 0)
  const { create } = useAddressMutations()
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Địa chỉ giao hàng</h2>
      <AddressChoice addresses={addresses} selected={selected} onSelect={onSelect} />
      {adding ? (
        <AddressForm
          allowDefault
          onSave={(input) =>
            create.mutateAsync(input).then((address) => {
              onSelect(address.id)
              setAdding(false)
            })
          }
          onCancel={() => setAdding(false)}
        />
      ) : (
        <Button variant="link" onClick={() => setAdding(true)}>
          Thêm địa chỉ mới
        </Button>
      )}
    </div>
  )
}

function PlaceOrderForm({
  busy,
  error,
  onSubmit,
}: {
  busy: boolean
  error: string | null
  onSubmit: (choice: { note: string; paymentMethod: PlaceOrderInput['paymentMethod'] }) => void
}) {
  const handle = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const paymentMethod = readText(data, 'paymentMethod') === 'ONLINE' ? 'ONLINE' : 'COD'
    onSubmit({ note: readText(data, 'note'), paymentMethod })
  }
  return (
    <form onSubmit={handle} className="space-y-4">
      <label className="block text-sm">
        Ghi chú cho đơn hàng (không bắt buộc)
        <textarea
          name="note"
          maxLength={NOTE_MAX}
          rows={3}
          className="mt-1 block w-full rounded border border-neutral-300 p-2"
        />
      </label>
      <fieldset className="space-y-2 text-sm">
        <legend className="font-medium">Phương thức thanh toán</legend>
        {(['COD', 'ONLINE'] as const).map((method) => (
          <label key={method} className="flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="paymentMethod"
              value={method}
              defaultChecked={method === 'COD'}
              aria-describedby={method === 'ONLINE' ? 'vnpay-test-card' : undefined}
            />
            {PAYMENT_METHOD_LABELS[method]}
          </label>
        ))}
        {/* WEB-26: VNPay sandbox chỉ nhận thẻ test; số thẻ VNPay công bố cho mọi tài khoản sandbox */}
        <p id="vnpay-test-card" className="text-neutral-600">
          Bản demo dùng VNPay sandbox, không trừ tiền thật. Trả thử bằng thẻ ngân hàng NCB số 9704
          1985 2619 1432 198, tên chủ thẻ NGUYEN VAN A, ngày phát hành 07/15, mã OTP 123456.
        </p>
      </fieldset>
      <NoticeText notice={error === null ? null : { tone: 'error', text: error }} />
      <Button type="submit" size="block" disabled={busy}>
        {busy ? 'Đang đặt hàng…' : 'Đặt hàng'}
      </Button>
    </form>
  )
}

/** Rời Stride sang trang VNPay; câu chữ hiện trong lúc trình duyệt tải trang mới. */
function GoToVnpay({ url }: { url: string }) {
  useEffect(() => browser.assign(url), [url])
  return <p className="mx-auto max-w-5xl">Đang chuyển sang VNPay để thanh toán…</p>
}
