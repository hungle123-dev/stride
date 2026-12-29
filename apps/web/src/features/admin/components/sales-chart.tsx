import { useState } from 'react'

interface Point {
  /** Ngày dạng `24/12`. */
  label: string
  value: number
  previous: number
}

interface SalesChartProps {
  points: Point[]
  /** Tên đại lượng đang vẽ, cho trình đọc màn hình. */
  title: string
  format: (value: number) => string
  /** Cách ghi ngắn ở trục dọc. */
  short: (value: number) => string
}

const WIDTH = 700
const HEIGHT = 200
const LEFT = 70
const GRID = 4

const describe = (point: Point, format: SalesChartProps['format']) =>
  `${point.label}: ${format(point.value)} (kỳ trước ${format(point.previous)})`

interface GridProps {
  top: number
  y: (value: number) => number
  short: (value: number) => string
}

function Grid({ top, y, short }: GridProps) {
  return Array.from({ length: GRID + 1 }, (_, i) => (i * top) / GRID).map((tick) => (
    <g key={tick}>
      <line x1={LEFT} x2={WIDTH} y1={y(tick)} y2={y(tick)} className="stroke-neutral-200" />
      <text x={0} y={y(tick) + 4} className="fill-neutral-500">
        {short(tick)}
      </text>
    </g>
  ))
}

/** Đỉnh trục là số tròn (1, 2, 5 × 10ⁿ mỗi vạch) để nhãn dễ đọc. */
function ceiling(max: number): number {
  const step = Math.max(1, max / GRID)
  const unit = 10 ** Math.floor(Math.log10(step))
  return GRID * unit * ([1, 2, 5, 10].find((n) => n * unit >= step) ?? 10)
}

/**
 * Đường của kỳ này (đậm) so với kỳ trước (nét đứt), cùng một trục. SVG vẽ tay: một biểu đồ
 * không đáng thêm thư viện. Rê chuột vào một ngày thấy số; danh sách ẩn cho trình đọc màn hình.
 */
export function SalesChart({ points, title, format, short }: SalesChartProps) {
  const [index, setIndex] = useState<number>()
  const active = points[index ?? points.length - 1]
  return (
    <figure onPointerLeave={() => setIndex(undefined)}>
      {active && (
        <figcaption className="mb-2 flex flex-wrap gap-x-3 text-xs tabular-nums">
          <strong>{active.label}</strong>
          <span>{format(active.value)}</span>
          <span className="text-neutral-500">Kỳ trước {format(active.previous)}</span>
        </figcaption>
      )}
      <Plot points={points} short={short} index={index} onInspect={setIndex} />
      <ul aria-label={`${title} theo ngày`} className="sr-only">
        {points.map((point) => (
          <li key={point.label}>{describe(point, format)}</li>
        ))}
      </ul>
    </figure>
  )
}

interface PlotProps extends Pick<SalesChartProps, 'points' | 'short'> {
  index: number | undefined
  onInspect: (i: number) => void
}
function Plot({ points, short, index, onInspect }: PlotProps) {
  const top = ceiling(Math.max(0, ...points.flatMap((p) => [p.value, p.previous])))
  const step = (WIDTH - LEFT - 40) / Math.max(1, points.length - 1)
  const x = (i: number) => LEFT + i * step
  // Ngày hoàn nhiều hơn bán thì doanh số âm: đường nằm ở đáy, số thật vẫn hiện ở chú thích
  const y = (value: number) => HEIGHT - (Math.max(0, value) / top) * (HEIGHT - 10)
  const line = (pick: (p: Point) => number) =>
    points.map((p, i) => `${x(i)},${y(pick(p))}`).join(' ')
  // Không quá 6 nhãn ngày, để 30 ngày không chồng chữ
  const every = Math.ceil((points.length - 1) / 5)
  return (
    <svg
      viewBox={`0 -16 ${WIDTH} ${HEIGHT + 40}`}
      aria-hidden="true"
      className="w-full text-2xl sm:text-base"
    >
      <Grid top={top} y={y} short={short} />
      <polyline
        points={line((p) => p.previous)}
        fill="none"
        strokeDasharray="5 5"
        className="stroke-neutral-400"
        strokeWidth={2}
      />
      <polygon
        points={`${x(0)},${HEIGHT} ${line((p) => p.value)} ${x(points.length - 1)},${HEIGHT}`}
        className="fill-brand/10"
      />
      <polyline
        points={line((p) => p.value)}
        fill="none"
        className="stroke-brand"
        strokeWidth={2}
      />
      {points.map((point, i) => (
        <g
          key={point.label}
          className="group"
          onPointerEnter={() => onInspect(i)}
          onPointerDown={() => onInspect(i)}
        >
          <rect x={x(i) - step / 2} width={step} height={HEIGHT} fill="transparent" />
          <circle
            cx={x(i)}
            cy={y(point.value)}
            r={index === i ? 7 : 4}
            className="fill-brand stroke-white group-hover:stroke-ink"
            strokeWidth={2}
          />
          {(i === points.length - 1 || (i % every === 0 && points.length - 1 - i >= every / 2)) && (
            <text x={x(i)} y={HEIGHT + 20} textAnchor="middle" className="fill-neutral-500">
              {point.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  )
}
