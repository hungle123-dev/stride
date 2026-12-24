import { useState } from 'react'
import { IconButton } from '@/components/actions/icon-button.tsx'
import { ToggleButton } from '@/components/actions/toggle-button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import type { Colorway } from '@/features/catalog/api/products-api.ts'

// Khung chờ của trang chi tiết dùng cùng khung này để tải xong không nhảy
export const IMAGE_BOX = '-mx-6 aspect-square bg-neutral-100 lg:mx-0 lg:aspect-[1.08]'

interface GalleryNavProps {
  images: Colorway['images']
  index: number
  onSelect: (index: number) => void
}

/**
 * Ảnh của một phối màu. Ảnh lớn là phần tử LCP: `fetchpriority="high"`, không tải lười, và khớp ảnh
 * mà `early-product.js` tải trước. Cha đặt `key` theo phối màu để đổi màu thì quay về ảnh đầu.
 */
export function ProductGallery({ colorway }: { colorway: Colorway }) {
  const [index, setIndex] = useState(0)
  const { images } = colorway
  const current = images[index]
  if (current === undefined) return <div aria-hidden="true" className={IMAGE_BOX} />
  return (
    <section aria-label={`Ảnh ${colorway.name}`} className="lg:sticky lg:top-6">
      <img
        src={current.url}
        alt={current.alt}
        fetchPriority="high"
        className={`${IMAGE_BOX} w-[calc(100%+3rem)] max-w-none object-contain lg:w-full`}
      />
      {images.length > 1 && <GalleryNav images={images} index={index} onSelect={setIndex} />}
    </section>
  )
}

/** Dưới ảnh lớn: dải ảnh nhỏ, rồi số thứ tự và nút lùi, tiến. */
function GalleryNav({ images, index, onSelect }: GalleryNavProps) {
  const step = (delta: number) => onSelect((index + delta + images.length) % images.length)
  return (
    <>
      <ul className="mt-3 flex gap-2.5 overflow-x-auto">
        {images.map((image, position) => (
          <li key={image.url} className="shrink-0">
            <ToggleButton
              look="thumb"
              aria-label={`Xem ảnh ${position + 1}`}
              pressed={position === index}
              onClick={() => onSelect(position)}
            >
              <img src={image.url} alt="" loading="lazy" className="size-full object-cover" />
            </ToggleButton>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex items-center justify-between text-xs text-neutral-500">
        <p>
          Ảnh sản phẩm · {index + 1}/{images.length}
        </p>
        <div className="flex gap-1">
          <IconButton label="Ảnh trước" size="sm" onClick={() => step(-1)}>
            <Icon name="chevron-left" className="size-5" />
          </IconButton>
          <IconButton label="Ảnh sau" size="sm" onClick={() => step(1)}>
            <Icon name="chevron-right" className="size-5" />
          </IconButton>
        </div>
      </div>
    </>
  )
}
