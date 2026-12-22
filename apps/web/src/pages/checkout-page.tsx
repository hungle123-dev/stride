import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import type { Address } from '../api/addresses.ts'
import type { Cart } from '../api/cart.ts'
import { checkoutErrorMessage } from '../messages/checkout-errors.ts'
import { AddressChoice } from '../components/account/address-choice.tsx'
import { AddressForm } from '../components/account/address-form.tsx'
import { ErrorMessage } from '../components/ui/error-message.tsx'
import { OrderSummary } from '../components/cart/order-summary.tsx'
import { ADDRESSES_KEY, useAddresses, useAddressMutations } from '../hooks/use-addresses.ts'
import { CART_KEY, useCart } from '../hooks/use-cart.ts'
import { usePlaceOrder } from '../hooks/use-orders.ts'
import { useSession } from '../hooks/use-session.ts'
import { formatVnd } from '../lib/format-vnd.ts'

const NOTE_MAX = 500

/** Trang thanh toán (WEB-10): `/thanh-toan`. */
export function CheckoutPage() {
  const { user, isPending } = useSession()
  const location = useLocation()
  const cart = useCart()
  const addresses = useAddresses(user !== null)
  const place = usePlaceOrder()
  // Ở mức trang: lỗi thiếu hàng làm giỏ tải lại thành "chưa đặt được", câu báo vẫn phải còn
  const [error, setError] = useState<string | null>(null)

  // Đặt xong thì sang trang thành công trước khi giỏ (giờ đã rỗng) tải lại
  if (place.data) return <Navigate to={`/dat-hang-thanh-cong/${place.data.code}`} replace />
  if (isPending) return <p>Đang tải…</p>
  if (user === null) {
    return <Navigate to={`/dang-nhap?tiep=${encodeURIComponent(location.pathname)}`} replace />
  }
  if (cart.isError) return <ErrorMessage what="giỏ hàng" error={cart.error} />
  if (addresses.isError) return <ErrorMessage what="sổ địa chỉ" error={addresses.error} />
  if (cart.isPending || addresses.isPending) return <p>Đang tải…</p>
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

  const submit = (note: string) => {
    if (addressId === null) {
      setError('Hãy chọn hoặc thêm địa chỉ giao hàng.')
      return
    }
    setError(null)
    const input = { addressId, expectedTotal: cart.total, ...(note !== '' && { note }) }
    place.mutate(
      { input, idempotencyKey },
      {
        onError: (caught) => {
          setError(checkoutErrorMessage(caught, cart.items))
          // Giá, tồn kho hay địa chỉ vừa đổi: tải lại để khách thấy số mới rồi xác nhận
          void queryClient.invalidateQueries({ queryKey: CART_KEY })
          void queryClient.invalidateQueries({ queryKey: ADDRESSES_KEY })
        },
      },
    )
  }

  return (
    <div className="grid gap-8 md:grid-cols-[3fr_2fr]">
      <ShippingAddress addresses={addresses} selected={addressId} onSelect={setAddressId} />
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
        <OrderSummary subtotal={cart.subtotal} shippingFee={cart.shippingFee} total={cart.total} />
        <PlaceOrderForm busy={place.isPending} error={error} onSubmit={submit} />
      </aside>
    </div>
  )
}

function ShippingAddress({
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
        <button type="button" onClick={() => setAdding(true)} className="text-sm underline">
          Thêm địa chỉ mới
        </button>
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
  onSubmit: (note: string) => void
}) {
  const handle = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit(String(new FormData(event.currentTarget).get('note') ?? '').trim())
  }
  return (
    <form onSubmit={handle} className="space-y-4">
      <label className="block text-sm">
        Ghi chú cho đơn hàng (không bắt buộc)
        <textarea
          name="note"
          maxLength={NOTE_MAX}
          rows={3}
          className="mt-1 block w-full border border-neutral-300 p-2"
        />
      </label>
      <p className="text-sm text-neutral-600">Thanh toán khi nhận hàng (COD).</p>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="w-full bg-neutral-900 py-3 font-medium text-white disabled:opacity-50"
      >
        {busy ? 'Đang đặt hàng…' : 'Đặt hàng'}
      </button>
    </form>
  )
}
