import { useState } from 'react'
import { ToggleButton } from '@/components/actions/toggle-button.tsx'
import { Card } from '@/components/display/card.tsx'
import { Tag } from '@/components/display/tag.tsx'
import { InlineSelect } from '@/components/forms/inline-select.tsx'
import type { Dashboard } from '@/features/admin/api/dashboard-api.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { SalesChart } from './sales-chart.tsx'

const METRICS = {
  revenue: {
    label: 'Doanh số đã giao',
    format: formatVnd,
    short: (value: number) => `${(value / 1_000_000).toLocaleString('vi-VN')}tr`,
  },
  orders: {
    label: 'Số đơn đã giao',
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
  const [metric, setMetric] = useState<Metric>('revenue')
  const { label, format, short } = METRICS[metric]
  const compared = metric === 'revenue' ? data.revenue : data.deliveredOrders
  const points = data.series.map((day) => ({
    label: shortDay(day.date),
    value: day[metric],
    previous: metric === 'revenue' ? day.previousRevenue : day.previousOrders,
  }))
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Hiệu quả bán hàng</h2>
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
      <div className="mt-2 flex gap-5 border-b border-neutral-200">
        {(Object.keys(METRICS) as Metric[]).map((key) => (
          <ToggleButton
            key={key}
            look="underline"
            pressed={metric === key}
            onClick={() => setMetric(key)}
          >
            {METRICS[key].label}
          </ToggleButton>
        ))}
      </div>
      <p className="mt-4 text-xs text-neutral-500">
        {shortDay(data.from)} – {shortDay(data.to)} · So với {data.days} ngày trước
      </p>
      <p className="my-1 flex items-center gap-3 text-3xl font-bold">
        {format(compared.total)}
        {compared.changePercent !== null && (
          <Tag tone={compared.changePercent < 0 ? 'danger' : 'positive'}>
            {compared.changePercent > 0 && '+'}
            {compared.changePercent}%
          </Tag>
        )}
      </p>
      <p className="mb-3 text-xs text-neutral-500">- - - Kỳ trước {format(compared.previous)}</p>
      <SalesChart points={points} title={label} format={format} short={short} />
    </Card>
  )
}
