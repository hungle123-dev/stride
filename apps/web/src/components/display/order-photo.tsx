import { Icon } from './icon.tsx'

// Các đơn demo cũ chỉ lưu URL ảnh giữ chỗ, mã phối màu nằm trong tham số text.
function photoSource(url: string) {
  const code = /^https:\/\/placehold\.co\/[^?]+\?text=([A-Z0-9]+-\d{3})(?:%20|\+|$)/.exec(url)?.[1]
  return code ? '/catalog/' + code + '.webp' : url
}

export function OrderPhoto({ url, className }: { url: string | null; className: string }) {
  return (
    <span
      className={'relative grid place-items-center overflow-hidden bg-neutral-100 ' + className}
    >
      <Icon name="box" className="size-5 text-neutral-400" />
      {url && (
        <img
          key={url}
          className="absolute inset-0 size-full bg-neutral-100 object-cover"
          src={photoSource(url)}
          alt=""
          onError={(e) => {
            e.currentTarget.hidden = true
          }}
        />
      )}
    </span>
  )
}
