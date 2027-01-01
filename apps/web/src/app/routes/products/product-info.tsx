import { Suspense } from 'react'
import { Disclosure } from '@/components/display/disclosure.tsx'
import { SizeGuide, type Colorway, type ProductDetail } from '@/features/catalog/index.ts'
import { ReviewSection } from '@/features/reviews/index.ts'
import { SupportButton } from '@/features/support/index.ts'

/** Phần dưới nút mua: giao hàng, mô tả, hướng dẫn chọn size, đánh giá. */
export function ProductInfo({ product, colorway }: { product: ProductDetail; colorway: Colorway }) {
  return (
    <div>
      <div className="space-y-2 border-t border-neutral-200 py-5 text-neutral-600">
        {/* Người quản trị xuống dòng để tách đoạn */}
        {product.description && <p className="whitespace-pre-line">{product.description}</p>}
        <p className="text-sm">
          Màu {colorway.name} · Mã {colorway.styleCode}
        </p>
      </div>
      <div className="border-t border-neutral-200 pt-5">
        <SizeGuide sizes={colorway.sizes.map((size) => size.size)} />
        <Disclosure title="Giao hàng và trả hàng" open={false}>
          <p className="mb-2 text-neutral-700">
            Giao tiêu chuẩn miễn phí trong 2–4 ngày. Thanh toán khi nhận hàng hoặc qua VNPay.
          </p>
          <SupportButton label="Xem điều kiện" tone="underline" className="text-sm" />
        </Disclosure>
        {/* fallback rỗng: chunk nhỏ, tải gần như ngay; khung chờ chỉ làm trang giật thêm một lần */}
        <Suspense fallback={null}>
          <ReviewSection slug={product.slug} />
        </Suspense>
      </div>
    </div>
  )
}
