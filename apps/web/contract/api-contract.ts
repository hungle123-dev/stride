/**
 * Hợp đồng phản hồi giữa API và web (05-api mục 4): chỉ có kiểu, chạy trong `pnpm typecheck`.
 * API đổi hình dạng phản hồi mà web không đổi theo thì dòng tương ứng báo lỗi.
 */
import type { Cart as ApiCart } from '../../api/src/modules/cart/services/cart.service.ts'
import type { ProductCard as ApiCard } from '../../api/src/modules/catalog/models/product-card.ts'
import type { ProductDetail as ApiProduct } from '../../api/src/modules/catalog/models/product-detail.ts'
import type { OrderDetail as ApiOrder } from '../../api/src/modules/order/models/order-detail.ts'
import type { CheckoutQuote as ApiQuote } from '../../api/src/modules/order/services/checkout.service.ts'
import type { Cart, Quote } from '../src/features/cart/api/cart-api.ts'
import type { ProductDetail } from '../src/features/catalog/api/products-api.ts'
import type { OrderDetail } from '../src/features/orders/api/orders-api.ts'
import type { ProductCardData } from '../src/types/api.ts'

/** Dạng đi qua JSON: `Date` thành chuỗi. */
type Json<T> = T extends Date
  ? string
  : T extends number // `Money` là number có nhãn
    ? number
    : T extends readonly (infer Item)[]
      ? Json<Item>[]
      : T extends object
        ? { [Key in keyof T]: Json<T[Key]> }
        : T

/** Chỉ biên dịch được khi phản hồi của API dùng được làm kiểu web đang đọc. */
type Satisfies<Web, _Api extends Web> = true

export type Contract = [
  Satisfies<Cart, Json<ApiCart>>,
  Satisfies<Quote, Json<ApiQuote>>,
  Satisfies<OrderDetail, Json<ApiOrder>>,
  Satisfies<ProductDetail, Json<ApiProduct>>,
  Satisfies<ProductCardData, Json<ApiCard>>,
]
