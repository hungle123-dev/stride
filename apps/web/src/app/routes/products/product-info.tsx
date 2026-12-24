import { Suspense } from 'react'
import { Disclosure } from '@/components/display/disclosure.tsx'
import { SizeGuide, type Colorway, type ProductDetail } from '@/features/catalog/index.ts'
import { ReviewSection } from '@/features/reviews/index.ts'

/** Phần dưới nút mua: giao hàng, mô tả, hướng dẫn chọn size, đánh giá. */
export function ProductInfo({ product, colorway }: { product: ProductDetail; colorway: Colorway }) {
  return (
    <div className="space-y-9">
      {/* Phí và ngưỡng miễn phí là cấu hình ở server (BR-07), nên không ghi số ở đây */}
      <div className="rounded-lg bg-neutral-100 p-6 text-sm">
        <p className="font-medium">Phí giao hàng tính ở giỏ hàng theo tổng tiền</p>
        <p className="text-neutral-600">
          Thanh toán khi nhận hàng hoặc qua VNPay. Huỷ miễn phí khi đơn còn chờ xác nhận.
        </p>
      </div>
      <div className="space-y-4">
        {product.description && <p>{product.description}</p>}
        <ul className="list-disc space-y-1 pl-5">
          <li>Màu hiển thị: {colorway.name}</li>
          <li>Mã: {colorway.styleCode}</li>
        </ul>
      </div>
      <div className="border-t border-neutral-200 pt-6">
        <SizeGuide sizes={colorway.sizes.map((size) => size.size)} />
        <Disclosure title="Giao hàng & huỷ đơn" open={false}>
          <p className="text-neutral-700">
            Bạn xem phí giao hàng trong giỏ trước khi đặt. Đơn còn chờ xác nhận thì tự huỷ được
            trong mục Đơn hàng; đơn trả online chưa thanh toán trong thời hạn sẽ tự huỷ.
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
