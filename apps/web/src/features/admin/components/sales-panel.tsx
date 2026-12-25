import { useState } from 'react'
import { ToggleButton } from '@/components/actions/toggle-button.tsx'
import { Card } from '@/components/display/card.tsx'
import { Tag } from '@/components/display/tag.tsx'
import { InlineSelect } from '@/components/forms/inline-select.tsx'
import type { Dashboard } from '@/features/admin/api/dashboard-api.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { SalesChart } from './sales-chart.tsx'

const METRICS = {
  placed: {
    label: 'Đơn đặt',
    compact: 'Đơn đặt',
    key: 'placedOrders',
    previous: 'previousPlaced',
    format: (value: number) => `${value} đơn`,
    short: String,
  },
  revenue: {
    key: 'revenue',
    previous: 'previousRevenue',
    label: 'Doanh số đã giao',
    compact: 'Doanh số',
    format: formatVnd,
    short: (value: number) =>
      value < 1000
        ? String(value)
        : value < 1_000_000
          ? `${value / 1000}k`
          : `${(value / 1_000_000).toLocaleString('vi-VN')}tr`,
  },
  orders: {
    key: 'deliveredOrders',
    previous: 'previousOrders',
    label: 'Số đơn đã giao',
    compact: 'Đã giao',
    format: (value: number) => `${value} đơn`,
    short: (value: number) => String(value),
  },
} as const

type Metric = keyof typeof METRICS

const shortDay = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`

interface SalesPanelProps {
  data: Dashboard
  days: number
  onDaysChange: (days: number) => void
}

/** "Hiệu quả bán hàng" (FR-ADM-08, BR-25). */
export function SalesPanel({ data, days, onDaysChange }: SalesPanelProps) {
  const [selection, setMetric] = useState<Metric>()
  const metric = selection ?? (data.revenue.total || data.revenue.previous ? 'revenue' : 'placed')
  const { label, format, short, key: totalKey, previous } = METRICS[metric]
  const compared = data[totalKey]
  const points = data.series.map((day) => ({
    label: shortDay(day.date),
    value: day[metric],
    previous: day[previous],
  }))
  return (
    <Card>
      <SalesControls
        days={days}
        onDaysChange={onDaysChange}
        metric={metric}
        setMetric={setMetric}
      />
      {days !== data.days && (
        <p role="status" className="mt-2 text-sm">
          Đang tải dữ liệu {days} ngày…
        </p>
      )}
      <p className="mt-4 text-xs text-neutral-500">
        {shortDay(data.from)} – {shortDay(data.to)} · So với {data.days} ngày trước
      </p>
      <p className="my-1 flex flex-wrap items-center gap-3 text-2xl sm:text-3xl font-bold">
        {format(compared.total)}
        {compared.changePercent !== null && (
          <Tag tone={compared.changePercent < 0 ? 'danger' : 'positive'}>
            {compared.changePercent > 0 && '+'}
            {compared.changePercent}%
          </Tag>
        )}
      </p>
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-600">
        <span className="flex items-center gap-2">
          <span className="w-5 border-t-2 border-dashed border-neutral-400" /> Kỳ trước{' '}
          {format(compared.previous)}
        </span>
        {metric === 'placed' && <span>Bao gồm cả đơn đã hủy</span>}
      </div>
      <SalesChart
        key={metric + data.days}
        points={points}
        title={label}
        format={format}
        short={short}
      />
      {compared.total === 0 && (
        <p className="mt-3 text-sm text-neutral-600">
          {metric === 'placed'
            ? 'Chưa có đơn đặt trong kỳ này.'
            : 'Chưa có đơn giao thành công trong kỳ này.'}
        </p>
      )}
    </Card>
  )
}

interface ControlsProps extends Omit<SalesPanelProps, 'data'> {
  metric: Metric
  setMetric: (metric: Metric) => void
}
function SalesControls({ metric, setMetric, days, onDaysChange }: ControlsProps) {
  return (
    <>
      {' '}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Hiệu quả bán hàng</h2>
        <InlineSelect
          label="Khoảng thời gian"
          value={days}
          onChange={(event) => onDaysChange(Number(event.target.value))}
        >
          {[7, 14, 30].map((value) => (
            <option key={value} value={value}>
              {value} ngày qua
            </option>
          ))}
        </InlineSelect>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 sm:gap-x-4 border-b border-neutral-200">
        {(Object.keys(METRICS) as Metric[]).map((key) => (
          <ToggleButton
            key={key}
            look="underline"
            aria-label={METRICS[key].label}
            pressed={metric === key}
            onClick={() => setMetric(key)}
          >
            <span className="sm:hidden text-xs">{METRICS[key].compact}</span>
            <span className="hidden sm:inline">{METRICS[key].label}</span>
          </ToggleButton>
        ))}
      </div>
    </>
  )
}
