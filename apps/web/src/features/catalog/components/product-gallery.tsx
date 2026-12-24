import { useState } from 'react'
import { Icon } from '@/components/ui/icon.tsx'
import type { Colorway } from '@/features/catalog/api/products-api.ts'

// Khung chờ của trang chi tiết dùng cùng khung này để tải xong không nhảy
export const IMAGE_BOX = '-mx-6 aspect-square bg-neutral-100 lg:mx-0 lg:aspect-4/5 lg:rounded-lg'
const ARROW = 'grid size-9 place-items-center rounded-full bg-white hover:bg-neutral-200'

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
  const hasMany = images.length > 1

  return (
    <section
      aria-label={`Ảnh ${colorway.name}`}
      className="flex gap-3 lg:sticky lg:top-[calc(var(--sticky-top)+1.5rem)] lg:items-start"
    >
      {hasMany && <Thumbnails images={images} index={index} onSelect={setIndex} />}
      <div className="relative min-w-0 flex-1">
        <img
          src={current.url}
          alt={current.alt}
          fetchPriority="high"
          className={`${IMAGE_BOX} w-[calc(100%+3rem)] max-w-none object-cover lg:w-full`}
        />
        {hasMany && <ImageControls images={images} index={index} onSelect={setIndex} />}
      </div>
    </section>
  )
}

/** Dải ảnh nhỏ dọc bên trái, chỉ ở màn rộng. */
function Thumbnails({ images, index, onSelect }: GalleryNavProps) {
  return (
    <ul className="hidden shrink-0 flex-col gap-2 lg:flex">
      {images.map((image, position) => (
        <li key={image.url}>
          <button
            type="button"
            aria-label={`Xem ảnh ${position + 1}`}
            aria-pressed={position === index}
            onClick={() => onSelect(position)}
            className="block size-15 overflow-hidden rounded bg-neutral-100 opacity-60 hover:opacity-100 aria-pressed:opacity-100 aria-pressed:outline-[1.5px] aria-pressed:outline-ink"
          >
            <img src={image.url} alt="" loading="lazy" className="size-full object-cover" />
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Trên ảnh lớn: nút lùi, tiến; màn hẹp thêm vạch cho biết đang ở ảnh thứ mấy. */
function ImageControls({ images, index, onSelect }: GalleryNavProps) {
  const step = (delta: number) => onSelect((index + delta + images.length) % images.length)
  return (
    <>
      <p
        aria-hidden="true"
        className="absolute inset-x-0 bottom-4 flex justify-center gap-1.5 lg:hidden"
      >
        {images.map((image, position) => (
          <span
            key={image.url}
            className={`h-1 rounded-full ${position === index ? 'w-6 bg-ink' : 'w-2 bg-neutral-400'}`}
          />
        ))}
      </p>
      <div className="absolute right-0 bottom-6 flex gap-2 lg:right-6">
        <button type="button" aria-label="Ảnh trước" className={ARROW} onClick={() => step(-1)}>
          <Icon name="chevron-left" className="size-5" />
        </button>
        <button type="button" aria-label="Ảnh sau" className={ARROW} onClick={() => step(1)}>
          <Icon name="chevron-right" className="size-5" />
        </button>
      </div>
    </>
  )
}
