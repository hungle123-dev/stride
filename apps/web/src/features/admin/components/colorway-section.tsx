import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { INLINE_FIELD_CLASS } from '@/components/ui/field-class.ts'
import { Tag } from '@/components/ui/tag.tsx'
import { DEFAULT_THRESHOLD } from '@/features/admin/api/admin-inventory-api.ts'
import type { AdminColorway, AdminProduct } from '@/features/admin/api/admin-products-api.ts'
import { useColorwayMutations } from '@/features/admin/api/use-admin-products.ts'
import { COLOR_SWATCHES } from '@/utils/color-swatches.ts'
import { formErrorsFrom } from '@/utils/form-errors.ts'
import { ColorwayForm } from './colorway-form.tsx'
import { StockEditor } from './stock-editor.tsx'

const TAB =
  'inline-flex h-12 items-center gap-3 rounded-lg border border-neutral-200 pr-4 pl-2 text-sm font-medium hover:border-ink aria-pressed:border-[1.5px] aria-pressed:border-ink'

/** Phối màu của một sản phẩm ở trang sửa (WEB-15): mỗi lần sửa một phối màu, hoặc thêm phối màu mới. */
export function ColorwaySection({ product }: { product: AdminProduct }) {
  const save = useColorwayMutations(product.id)
  const [selected, setSelected] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const current = product.colorways.find(({ id }) => id === selected) ?? product.colorways[0]
  return (
    <section
      aria-labelledby="colorways-title"
      className="space-y-6 rounded-xl border border-neutral-200 bg-white p-6"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id="colorways-title" className="font-medium">
          Phối màu
        </h2>
        <Button variant="secondary" size="sm" onClick={() => setAdding(!adding)}>
          {adding ? 'Đóng' : 'Thêm phối màu'}
        </Button>
      </div>
      {product.colorways.length > 0 && !adding && (
        <ul className="flex flex-wrap gap-2">
          {product.colorways.map((colorway) => (
            <li key={colorway.id}>
              <ColorwayTab
                colorway={colorway}
                pressed={colorway === current}
                onClick={() => setSelected(colorway.id)}
              />
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <ColorwayForm
          submitLabel="Thêm phối màu"
          onSave={async (input) => {
            const { colorways } = await save.create.mutateAsync(input)
            setSelected(colorways.find((c) => c.styleCode === input.styleCode)?.id ?? null)
            setAdding(false)
          }}
        />
      ) : current ? (
        <ColorwayCard key={current.id} colorway={current} save={save} />
      ) : (
        <p className="text-sm">Chưa có phối màu nào.</p>
      )}
    </section>
  )
}

interface TabProps {
  colorway: AdminColorway
  pressed: boolean
  onClick: () => void
}

function ColorwayTab({ colorway, pressed, onClick }: TabProps) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onClick} className={TAB}>
      <span
        aria-hidden="true"
        className="size-8 rounded border border-neutral-200"
        style={{ background: COLOR_SWATCHES[colorway.colors[0] ?? ''] ?? '#e5e5e5' }}
      />
      {colorway.name} · {colorway.styleCode}
      {!colorway.isActive && <Tag tone="plain">Đang ẩn</Tag>}
    </button>
  )
}

type Save = ReturnType<typeof useColorwayMutations>

/** Thông tin bên trái, tồn kho bên phải. Hai phần lưu riêng: tồn kho lưu từng size kèm `version`. */
function ColorwayCard({ colorway, save }: { colorway: AdminColorway; save: Save }) {
  return (
    <article
      aria-label={`${colorway.styleCode} · ${colorway.name}`}
      className="grid items-start gap-9 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
    >
      <ColorwayForm
        initial={colorway}
        submitLabel="Lưu phối màu"
        onSave={(patch) => save.update.mutateAsync({ id: colorway.id, patch })}
      />
      <div>
        <h3 className="mb-2 text-sm font-medium">Tồn kho theo size</h3>
        <SizeList colorway={colorway} save={save} />
      </div>
    </article>
  )
}

/** Chữ nhắc cạnh ô tồn, cùng ngưỡng với trang "Sắp hết hàng". */
function StockWarning({ stock }: { stock: number }) {
  if (stock > DEFAULT_THRESHOLD) return null
  const [text, color] = stock === 0 ? ['Hết', 'text-danger'] : ['Sắp hết', 'text-accent']
  return <span className={`text-xs font-medium ${color}`}>{text}</span>
}

function SizeList({ colorway, save }: { colorway: AdminColorway; save: Save }) {
  const [size, setSize] = useState('')
  const [error, setError] = useState<string | null>(null)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      await save.createSku.mutateAsync({ colorwayId: colorway.id, size: size.trim() })
      setError(null)
      setSize('')
    } catch (caught) {
      const errors = formErrorsFrom(caught)
      setError(errors.fields['size'] ?? errors.form ?? 'Không thêm được size.')
    }
  }
  const inputId = `size-${colorway.id}`
  return (
    <div className="space-y-2">
      <ul
        aria-label={`Size của ${colorway.styleCode}`}
        className="divide-y divide-neutral-200 rounded-xl border border-neutral-200"
      >
        {colorway.skus.map((sku) => (
          <li key={sku.id} className="flex items-center justify-between gap-2 px-4 py-2">
            <StockEditor sku={sku} label={`Tồn size ${sku.size}`} />
            <StockWarning stock={sku.stock} />
          </li>
        ))}
      </ul>
      <form onSubmit={submit} className="flex items-center gap-2">
        <label htmlFor={inputId} className="text-sm">
          Thêm size
        </label>
        <input
          id={inputId}
          name="size"
          value={size}
          onChange={(event) => setSize(event.target.value)}
          placeholder="42, 42.5, M, ONE_SIZE"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={`${INLINE_FIELD_CLASS} w-44`}
        />
        <Button type="submit" variant="secondary" size="sm" disabled={save.createSku.isPending}>
          Thêm
        </Button>
      </form>
      {error && (
        <p id={`${inputId}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
