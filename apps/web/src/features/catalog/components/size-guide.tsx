import { lazy, Suspense } from 'react'
import { Disclosure } from '@/components/display/disclosure.tsx'
import { hasSizeGuide, isShoeSize, SIZE_GUIDE_ID } from '@/features/catalog/utils/size-guide.ts'

// Bảng nằm trong mục gập sẵn nên tải riêng (WEB-13): hiện muộn cũng không đẩy trang
const SizeTable = lazy(async () => ({ default: (await import('./size-table.tsx')).SizeTable }))

/** Bảng size (WEB-03): một mục gập sẵn ở trang chi tiết, nút "Hướng dẫn chọn size" mở ra. */
export function SizeGuide({ sizes }: { sizes: string[] }) {
  if (!hasSizeGuide(sizes)) return null
  return (
    <Disclosure id={SIZE_GUIDE_ID} title="Bảng size" open={false}>
      <Suspense fallback={null}>
        <SizeTable kind={sizes.some(isShoeSize) ? 'shoe' : 'apparel'} />
      </Suspense>
    </Disclosure>
  )
}
