import { Suspense } from 'react'
import { Disclosure } from '@/components/display/disclosure.tsx'
import { SizeGuide, type Colorway, type ProductDetail } from '@/features/catalog/index.ts'
import { ReviewSection } from '@/features/reviews/index.ts'

/** Phần dưới nút mua: giao hàng, mô tả, hướng dẫn chọn size, đánh giá. */
export function ProductInfo({ product, colorway }: { product: ProductDetail; colorway: Colorway }) {
  return (
    <div>
      <div className="space-y-2 border-t border-neutral-200 py-5 text-neutral-600">
        {product.description && <p>{product.description}</p>}
        <p className="text-sm">
          Màu {colorway.name} · Mã {colorway.styleCode}
        </p>
      </div>
      <div className="border-t border-neutral-200 pt-5">
        <SizeGuide sizes={colorway.sizes.map((size) => size.size)} />
        <Disclosure title="Giao hàng & huỷ đơn" open={false}>
          <p className="text-neutral-700">
            Thanh toán khi nhận hàng hoặc qua VNPay. Bạn xem phí giao hàng trong giỏ trước khi đặt.
            Đơn còn chờ xác nhận thì tự huỷ được trong mục Đơn hàng; đơn trả online chưa thanh toán
            trong thời hạn sẽ tự huỷ.
          </p>
        </Disclosure>
        {/* fallback rỗng: chunk nhỏ, tải gần như ngay; khung chờ chỉ làm trang giật thêm một lần */}
        <Suspense fallback={null}>
          <ReviewSection slug={product.slug} />
        </Suspense>
      </div>
    </div>
  )
}
