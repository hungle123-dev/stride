import { useState } from 'react'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { IconButton } from '@/components/actions/icon-button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { productListPath } from '@/features/catalog/index.ts'

const SLIDES = [
  {
    image: '/campaign/trail-1280.webp',
    srcSet: '/campaign/trail-768.webp 768w, /campaign/trail-1280.webp 1280w',
    eyebrow: 'Chạy bộ địa hình',
    title: ['Ra khỏi', 'lối quen.'],
    action: 'Khám phá đồ chạy bộ',
    to: productListPath({ sport: 'chay-bo' }),
  },
  {
    image: '/campaign/running.webp',
    eyebrow: 'Chạy đường phố',
    title: ['Chạy theo', 'cách bạn.'],
    action: 'Xem Pace Runner',
    to: productListPath({ q: 'Pace Runner' }),
  },
  {
    image: '/campaign/street.webp',
    eyebrow: 'Áo khoác nhẹ',
    title: ['Đón gió', 'đầu ngày.'],
    action: 'Xem áo khoác gió',
    to: productListPath({ q: 'Windrunner' }),
  },
] as const

/**
 * Banner chính, kín bề ngang, ảnh tự host. Ảnh đầu là phần tử LCP nên tải ưu tiên; hai ảnh sau
 * chỉ tải khi khách bấm tới. Không tự chuyển (NFR-11).
 */
export function HomeHero() {
  const [index, setIndex] = useState(0)
  const slide = SLIDES[index] ?? SLIDES[0]
  const move = (step: number) => setIndex((index + step + SLIDES.length) % SLIDES.length)
  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate -mx-6 -mt-6 flex h-[clamp(30rem,68vh,51rem)] flex-col items-start justify-end gap-6 px-6 pb-12 text-white lg:-mx-12 lg:px-[4vw]"
    >
      <img
        key={slide.image}
        src={slide.image}
        srcSet={'srcSet' in slide ? slide.srcSet : undefined}
        sizes="100vw"
        fetchPriority="high"
        alt=""
        className="absolute inset-0 -z-20 size-full object-cover"
      />
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-ink/70 to-transparent" />
      <p className="flex items-center gap-2.5 text-xs font-semibold tracking-widest uppercase">
        <span aria-hidden="true" className="h-0.75 w-6.5 bg-brand" />
        Stride / {slide.eyebrow}
      </p>
      <h1
        id="hero-title"
        aria-live="polite"
        className="font-display-caps text-[clamp(4.25rem,8.6vw,9.5rem)]"
      >
        {slide.title.map((line) => (
          <span key={line} className="block">
            {line}{' '}
          </span>
        ))}
      </h1>
      <ButtonLink to={slide.to} variant="secondary" className="text-ink">
        {slide.action} <Icon name="arrow-right" className="ml-4 size-5" />
      </ButtonLink>
      <div className="absolute top-4 right-4 flex items-center gap-2 text-sm font-semibold sm:top-auto sm:right-[4vw] sm:bottom-12">
        <span className="mr-2" aria-hidden="true">
          0{index + 1} / 0{SLIDES.length}
        </span>
        <IconButton label="Ảnh trước" tone="white" className="text-ink" onClick={() => move(-1)}>
          <Icon name="chevron-left" className="size-5" />
        </IconButton>
        <IconButton label="Ảnh tiếp" tone="white" className="text-ink" onClick={() => move(1)}>
          <Icon name="chevron-right" className="size-5" />
        </IconButton>
      </div>
    </section>
  )
}
