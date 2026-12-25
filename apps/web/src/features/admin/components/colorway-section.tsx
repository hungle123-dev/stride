import { useState } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { ToggleButton } from '@/components/actions/toggle-button.tsx'
import { Card } from '@/components/display/card.tsx'
import { Swatch } from '@/components/display/swatch.tsx'
import { Tag } from '@/components/display/tag.tsx'
import type { AdminColorway, AdminProduct } from '@/features/admin/api/admin-products-api.ts'
import { useColorwayMutations } from '@/features/admin/api/use-admin-products.ts'
import { ColorwayForm } from './colorway-form.tsx'
import { SizeList } from './size-list.tsx'

/** Phối màu của một sản phẩm ở trang sửa (WEB-15): mỗi lần sửa một phối màu, hoặc thêm phối màu mới. */
export function ColorwaySection({
  product,
  current,
  onSelect,
}: {
  product: AdminProduct
  current: AdminColorway | undefined
  onSelect: (id: string) => void
}) {
  const save = useColorwayMutations(product.id)
  const [adding, setAdding] = useState(false)
  return (
    <Card aria-labelledby="colorways-title" className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h2 id="colorways-title" className="font-semibold">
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
                onClick={() => onSelect(colorway.id)}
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
            const created = colorways.find(
              (c) =>
                !product.colorways.some((previous) => previous.id === c.id) &&
                (!input.styleCode || c.styleCode === input.styleCode.trim().toUpperCase()),
            )
            if (created) onSelect(created.id)
            setAdding(false)
          }}
        />
      ) : current ? (
        <ColorwayCard key={current.id} colorway={current} save={save} />
      ) : (
        <p className="text-sm">Chưa có phối màu nào.</p>
      )}
    </Card>
  )
}

interface TabProps {
  colorway: AdminColorway
  pressed: boolean
  onClick: () => void
}

function ColorwayTab({ colorway, pressed, onClick }: TabProps) {
  return (
    <ToggleButton look="tab" pressed={pressed} onClick={onClick}>
      {colorway.images[0] ? (
        <img src={colorway.images[0].url} alt="" className="size-10 rounded object-contain" />
      ) : (
        <Swatch color={colorway.colors[0]} className="size-8 rounded" />
      )}
      {colorway.name} · {colorway.styleCode}
      {!colorway.isActive && <Tag tone="plain">Đang ẩn</Tag>}
    </ToggleButton>
  )
}

type Save = ReturnType<typeof useColorwayMutations>

/** Thông tin bên trái, tồn kho bên phải. Hai phần lưu riêng: tồn kho lưu từng size kèm `version`. */
function ColorwayCard({ colorway, save }: { colorway: AdminColorway; save: Save }) {
  return (
    <article
      aria-label={`${colorway.styleCode} · ${colorway.name}`}
      className="grid grid-cols-1 items-start gap-9 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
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
