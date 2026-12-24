import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
import { addressKeys, AddressPicker, useAddresses, type Address } from '@/features/account/index.ts'
import {
  CartAdjustments,
  cartKeys,
  CartSummary,
  useCart,
  type Cart,
} from '@/features/cart/index.ts'
import {
  checkoutErrorMessage,
  PlaceOrderForm,
  usePlaceOrder,
  type PlaceOrderInput,
} from '@/features/orders/index.ts'
import { browser } from '@/lib/browser.ts'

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
    <section className="mx-auto max-w-[1100px]">
      <title>Thanh toán | Stride</title>
      <h1 className="mb-9 font-display-caps text-5xl">Thanh toán</h1>
      <CartAdjustments cart={cart.data} />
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
          <Link to="/gio-hang" className="font-medium underline underline-offset-4">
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
    <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-21">
      <div>
        <section className="border-b border-neutral-200 pb-9">
          <h2 className="mb-6 text-xl font-medium">1. Giao tới</h2>
          <AddressPicker addresses={addresses} selected={addressId} onSelect={setAddressId} />
        </section>
        <PlaceOrderForm busy={place.isPending} total={cart.total} error={error} onSubmit={submit} />
      </div>
      <CartSummary cart={cart} className="lg:sticky lg:top-[calc(var(--sticky-top)+1.5rem)]" />
    </div>
  )
}

/** Rời Stride sang trang VNPay; câu chữ hiện trong lúc trình duyệt tải trang mới. */
function GoToVnpay({ url }: { url: string }) {
  useEffect(() => browser.assign(url), [url])
  return <p className="mx-auto max-w-[1100px]">Đang chuyển sang VNPay để thanh toán…</p>
}
