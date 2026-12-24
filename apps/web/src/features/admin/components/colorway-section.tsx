import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { INLINE_FIELD_CLASS } from '@/components/ui/field-class.ts'
import { Tag } from '@/components/ui/tag.tsx'
import type { AdminColorway, AdminProduct } from '@/features/admin/api/admin-products-api.ts'
import { useColorwayMutations } from '@/features/admin/api/use-admin-products.ts'
import { formErrorsFrom } from '@/utils/form-errors.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { ColorwayForm } from './colorway-form.tsx'
import { StockEditor } from './stock-editor.tsx'

/** Phối màu của một sản phẩm ở trang sửa (WEB-15): sửa từng phối màu, thêm size, thêm phối màu. */
export function ColorwaySection({ product }: { product: AdminProduct }) {
  const save = useColorwayMutations(product.id)
  // Đổi key sau khi tạo để form thêm mới trống lại
  const [created, setCreated] = useState(0)
  return (
    <section aria-labelledby="colorways-title" className="space-y-4">
      <h2 id="colorways-title" className="text-xl font-medium">
        Phối màu
      </h2>
      {product.colorways.length === 0 && <p className="text-sm">Chưa có phối màu nào.</p>}
      {product.colorways.map((colorway) => (
        <ColorwayCard key={colorway.id} colorway={colorway} save={save} />
      ))}
      <details className="rounded-xl border border-dashed border-neutral-300 bg-white p-6">
        <summary className="cursor-pointer font-medium">Thêm phối màu</summary>
        <div className="mt-4">
          <ColorwayForm
            key={created}
            submitLabel="Thêm phối màu"
            onSave={async (input) => {
              await save.create.mutateAsync(input)
              setCreated((n) => n + 1)
            }}
          />
        </div>
      </details>
    </section>
  )
}

type Save = ReturnType<typeof useColorwayMutations>

function ColorwayCard({ colorway, save }: { colorway: AdminColorway; save: Save }) {
  const title = `${colorway.styleCode} · ${colorway.name}`
  return (
    <article
      aria-label={title}
      className="space-y-4 rounded-xl border border-neutral-200 bg-white p-6"
    >
      <h3 className="font-medium">
        {title}
        {!colorway.isActive && (
          <>
            {' '}
            <Tag>Đang ẩn</Tag>
          </>
        )}
      </h3>
      <p className="text-sm text-neutral-500">
        {formatVnd(colorway.salePrice ?? colorway.price)}
        {colorway.salePrice !== null && <s className="ml-2">{formatVnd(colorway.price)}</s>} ·{' '}
        {colorway.images.length} ảnh
      </p>
      <SizeList colorway={colorway} save={save} />
      <details>
        <summary className="cursor-pointer text-sm font-medium underline underline-offset-4">
          Sửa phối màu
        </summary>
        <div className="mt-4">
          <ColorwayForm
            initial={colorway}
            submitLabel="Lưu phối màu"
            onSave={(patch) => save.update.mutateAsync({ id: colorway.id, patch })}
          />
        </div>
      </details>
    </article>
  )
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
      <ul aria-label={`Size của ${colorway.styleCode}`} className="grid gap-2 sm:grid-cols-2">
        {colorway.skus.map((sku) => (
          <li key={sku.id} className="rounded-lg border border-neutral-200 px-3 py-2">
            <StockEditor sku={sku} label={`Tồn size ${sku.size}`} />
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
