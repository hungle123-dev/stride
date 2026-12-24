import { formatVnd } from '@/utils/format-vnd.ts'

/** Phần của phối màu cần để nhắc lại món vừa thêm. */
export interface AddedColorway {
  name: string
  price: number
  salePrice: number | null
  images: readonly { url: string }[]
  sizes: readonly { skuId: string; size: string }[]
}

interface AddedProductProps {
  name: string
  colorway: AddedColorway
  size: string
}

/** Món vừa thêm vào giỏ, trong toast: khách kiểm lại được đúng màu, đúng size. */
export function AddedProduct({ name, colorway, size }: AddedProductProps) {
  const image = colorway.images[0]
  return (
    <div className="flex gap-3 text-sm">
      {image && (
        <img src={image.url} alt="" className="size-18 rounded-lg bg-neutral-100 object-cover" />
      )}
      <div>
        <p className="font-medium">{name}</p>
        <p className="text-neutral-500">
          {colorway.name} · Size {size}
        </p>
        <p className="font-medium">{formatVnd(colorway.salePrice ?? colorway.price)}</p>
      </div>
    </div>
  )
}
