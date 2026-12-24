import { useState } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { CARD_CLASS } from '@/components/display/card-class.ts'
import { Tag } from '@/components/display/tag.tsx'
import type { AdminColorway, AdminProduct } from '@/features/admin/api/admin-products-api.ts'
import { useColorwayMutations } from '@/features/admin/api/use-admin-products.ts'
import { COLOR_SWATCHES } from '@/utils/color-swatches.ts'
import { ColorwayForm } from './colorway-form.tsx'
import { SizeList } from './size-list.tsx'

const TAB =
  'inline-flex h-12 items-center gap-3 rounded-lg border border-neutral-200 pr-4 pl-2 text-sm font-medium hover:border-ink aria-pressed:border-[1.5px] aria-pressed:border-ink'

/** Phối màu của một sản phẩm ở trang sửa (WEB-15): mỗi lần sửa một phối màu, hoặc thêm phối màu mới. */
export function ColorwaySection({ product }: { product: AdminProduct }) {
  const save = useColorwayMutations(product.id)
  const [selected, setSelected] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const current = product.colorways.find(({ id }) => id === selected) ?? product.colorways[0]
  return (
    <section aria-labelledby="colorways-title" className={`${CARD_CLASS} space-y-6`}>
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
