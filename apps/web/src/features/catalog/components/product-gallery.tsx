import { useState } from 'react'
import { Icon } from '@/components/ui/icon.tsx'
import type { Colorway } from '@/features/catalog/api/products-api.ts'

const ARROW = 'grid size-9 place-items-center rounded-full bg-white hover:bg-neutral-200'

/**
 * Ảnh lớn kèm dải ảnh nhỏ (dọc bên trái ở màn rộng, ngang bên dưới ở màn hẹp). Ảnh lớn là phần tử
 * LCP: `fetchpriority="high"`, không tải lười, và khớp ảnh mà `early-product.js` tải trước. Ảnh nhỏ
 * tải lười; cha đặt `key` theo phối màu để đổi màu thì quay về ảnh đầu.
 */
export function ProductGallery({ colorway }: { colorway: Colorway }) {
  const [index, setIndex] = useState(0)
  const { images } = colorway
  const current = images[index]
  if (current === undefined) return <div className="aspect-square rounded-lg bg-neutral-100" />
  const step = (delta: number) => setIndex((index + delta + images.length) % images.length)

  return (
    <section
      aria-label={`Ảnh ${colorway.name}`}
      className="flex flex-col-reverse gap-3 lg:sticky lg:top-6 lg:flex-row lg:items-start"
    >
      {images.length > 1 && (
        <ul className="flex shrink-0 gap-2 overflow-x-auto lg:flex-col">
          {images.map((image, position) => (
            <li key={image.url}>
              <button
                type="button"
                aria-label={`Xem ảnh ${position + 1}`}
                aria-pressed={position === index}
                onClick={() => setIndex(position)}
                className="block size-15 overflow-hidden rounded bg-neutral-100 opacity-60 hover:opacity-100 aria-pressed:opacity-100 aria-pressed:outline-[1.5px] aria-pressed:outline-ink"
              >
                <img src={image.url} alt="" loading="lazy" className="size-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative min-w-0 flex-1">
        <img
          src={current.url}
          alt={current.alt}
          fetchPriority="high"
          className="aspect-square w-full rounded-lg bg-neutral-100 object-cover"
        />
        {images.length > 1 && (
          <div className="absolute right-6 bottom-6 flex gap-2">
            <button type="button" aria-label="Ảnh trước" className={ARROW} onClick={() => step(-1)}>
              <Icon name="chevron-left" className="size-5" />
            </button>
            <button type="button" aria-label="Ảnh sau" className={ARROW} onClick={() => step(1)}>
              <Icon name="chevron-right" className="size-5" />
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
