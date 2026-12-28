import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { Button } from '@/components/actions/button.tsx'
import { Steps } from '@/components/display/steps.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { NoticeText } from '@/components/feedback/notice-text.tsx'
import { addressKeys, AddressPicker, useAddresses, type Address } from '@/features/account/index.ts'
import {
  cartKeys,
  MergeNotice,
  OrderSummary,
  useCart,
  useQuote,
  type Cart,
  type ShippingMethod,
} from '@/features/cart/index.ts'
import {
  checkoutErrorMessage,
  PlaceOrderForm,
  usePlaceOrder,
  type PlaceOrderInput,
} from '@/features/orders/index.ts'
import { retryTransient } from '@/lib/api-client.ts'
import { browser } from '@/lib/browser.ts'

/** Trang thanh toán (WEB-10): `/thanh-toan`. */
export function CheckoutPage() {
  const cart = useCart()
  const addresses = useAddresses()
  const place = usePlaceOrder()
  // Ở mức trang: lỗi thiếu hàng làm giỏ tải lại thành "chưa đặt được", câu báo vẫn phải còn
  const [error, setError] = useState<string | null>(null)

  // Lỗi mạng, 5xx: đơn có thể đã tạo dù không nhận được phản hồi
  const unsure = place.isError && retryTransient(0, place.error)

  // Đơn online: sang VNPay trả tiền; trang VNPay chuyển khách về chi tiết đơn (WEB-22)
  if (place.data?.paymentUrl)
    return <GoToVnpay url={place.data.paymentUrl} code={place.data.code} />
  // Đặt xong thì sang trang thành công trước khi giỏ (giờ đã rỗng) tải lại
  if (place.data) return <Navigate to={`/dat-hang-thanh-cong/${place.data.code}`} replace />
  if (cart.isLoadingError) return <ErrorMessage what="giỏ hàng" error={cart.error} />
  if (addresses.isLoadingError) return <ErrorMessage what="sổ địa chỉ" error={addresses.error} />
  if (cart.isPending || addresses.isPending) return <LoadingMessage />
  if (cart.data.items.length === 0) {
    if (unsure) return <UnknownResult />
    // Vừa bị từ chối mà giỏ rỗng (đơn đã tạo từ trước): chuyển trang là mất câu báo
    if (error !== null) return <RejectedWithEmptyCart message={error} />
    return <Navigate to="/gio-hang" replace />
  }
  return (
    <section className="space-y-6">
      <title>Thanh toán | Stride</title>
      <Steps current={2} />
      <h1 className="text-4xl font-semibold">Thanh toán</h1>
      <MergeNotice />
      {unsure && <UnknownResult />}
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

type PlaceOrderChoice = {
  note: string
  paymentMethod: PlaceOrderInput['paymentMethod']
}

interface BodyProps {
  cart: Cart
  addresses: Address[]
  place: ReturnType<typeof usePlaceOrder>
  error: string | null
  setError: (error: string | null) => void
}

/** Gửi đơn theo địa chỉ, cách giao và tổng đang hiện (FR-ORD-01, 04). */
function useSubmitOrder({ cart, place, setError }: BodyProps, shipping: ShippingMethod) {
  // Một key cho cả lần thanh toán này: bấm lại hay thử lại sau lỗi mạng đều gửi đúng key đó
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const quote = useQuote(cart, shipping)
  const queryClient = useQueryClient()
  // Tổng đang hiện phải là của đúng cách giao và mã đang chọn, vì server so lại (BR-06)
  const total = quote.isPlaceholderData || quote.isError ? undefined : quote.data?.total

  const submit = (addressId: string | null, { note, paymentMethod }: PlaceOrderChoice) => {
    if (addressId === null) return setError('Hãy chọn hoặc thêm địa chỉ giao hàng.')
    if (total === undefined || place.isPending || place.isSuccess) return
    setError(null)
    const promoCode = quote.data?.promoCode
    const input = {
      addressId,
      expectedTotal: total,
      expectedLines: cart.items.map(({ skuId, quantity, unitPrice }) => ({
        skuId,
        quantity,
        unitPrice,
      })),
      paymentMethod,
      shippingMethod: shipping,
      ...(promoCode && { promoCode }),
      ...(note !== '' && { note }),
    }
    place.mutate(
      { input, idempotencyKey },
      {
        onSuccess: () => quote.applyCode(''),
        onError: (caught) => {
          // Chưa biết kết quả thì giữ nguyên trang: tải lại giỏ (có thể đã rỗng) là mất câu báo
          if (retryTransient(0, caught)) return
          setError(checkoutErrorMessage(caught, cart.items))
          // Giá, tồn kho hay địa chỉ vừa đổi: tải lại để khách thấy số mới rồi xác nhận
          void queryClient.invalidateQueries({ queryKey: cartKeys.all })
          void queryClient.invalidateQueries({ queryKey: addressKeys.all })
        },
      },
    )
  }

  return { quote, total, submit }
}

/** Cách giao nằm trên URL để tải lại trang không quay về giao thường. */
function useShippingChoice(): [ShippingMethod, (method: ShippingMethod) => void] {
  const [params, setParams] = useSearchParams()
  const chosen = params.get('giao') === 'nhanh' ? 'EXPRESS' : 'STANDARD'
  const choose = (method: ShippingMethod) =>
    setParams(method === 'EXPRESS' ? { giao: 'nhanh' } : {}, {
      replace: true,
      preventScrollReset: true,
    })
  return [chosen, choose]
}

function CheckoutBody(props: BodyProps) {
  const { cart, addresses, place, error } = props
  const preferred = addresses.find((a) => a.isDefault) ?? addresses[0]
  const [addressId, setAddressId] = useState<string | null>(preferred?.id ?? null)
  const [shipping, setShipping] = useShippingChoice()
  const { quote, total, submit } = useSubmitOrder(props, shipping)

  return (
    <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_32rem] lg:gap-18">
      <div>
        <section className="pb-6">
          <h2 className="mb-4 text-xl font-semibold">Thông tin giao hàng</h2>
          <AddressPicker
            addresses={addresses}
            selected={addressId}
            onSelect={(id) => {
              setAddressId(id)
              props.setError(null)
            }}
          />
        </section>
        <PlaceOrderForm
          id="place-order"
          shippingOptions={quote.data?.shippingOptions ?? []}
          shipping={shipping}
          onShippingChange={setShipping}
          onSubmit={(choice) => submit(addressId, choice)}
        />
      </div>
      <OrderSummary cart={cart} quote={quote} withLines>
        <NoticeText notice={error === null ? null : { tone: 'error', text: error }} />
        {quote.isError && <ErrorMessage what="tổng tiền" error={quote.error} />}
        <Button
          type="submit"
          form="place-order"
          size="block"
          disabled={place.isPending || total === undefined}
        >
          {place.isPending ? 'Đang đặt hàng…' : 'Đặt hàng'}
        </Button>
        <ButtonLink to="/gio-hang" variant="link">
          Sửa giỏ hàng
        </ButtonLink>
      </OrderSummary>
    </div>
  )
}

function UnknownResult() {
  return (
    <p role="alert" className="mb-6 rounded-xl border-[1.5px] border-danger p-4 text-sm">
      Chưa biết đơn đã đặt được chưa. Xem mục{' '}
      <Link to="/tai-khoan/don-hang" className="font-medium underline underline-offset-4">
        Đơn hàng
      </Link>{' '}
      trước khi đặt lại.
    </p>
  )
}

function RejectedWithEmptyCart({ message }: { message: string }) {
  return (
    <p role="alert">
      {message}{' '}
      <Link to="/tai-khoan/don-hang" className="font-medium underline underline-offset-4">
        Đơn hàng
      </Link>
    </p>
  )
}

/** Rời Stride sang trang VNPay; câu chữ hiện trong lúc trình duyệt tải trang mới. */
function GoToVnpay({ url, code }: { url: string; code: string }) {
  useEffect(() => {
    // Back từ VNPay phải về đơn vừa đặt, không về trang thanh toán với giỏ đã rỗng. Đổi URL
    // thẳng ở trình duyệt để trang này đứng yên tới khi rời đi
    window.history.replaceState(window.history.state, '', `/tai-khoan/don-hang/${code}`)
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) browser.reload()
    }
    window.addEventListener('pageshow', restore)
    browser.assign(url)
    return () => window.removeEventListener('pageshow', restore)
  }, [url, code])
  return <p className="mx-auto max-w-[1100px]">Đang chuyển sang VNPay để thanh toán…</p>
}
