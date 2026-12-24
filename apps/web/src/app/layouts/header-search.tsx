import { useId, useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { Icon } from '@/components/display/icon.tsx'
import { TextInput } from '@/components/forms/text-input.tsx'
import { productListPath, SearchSuggestions } from '@/features/catalog/index.ts'
import { readText } from '@/utils/form-data.ts'

/**
 * Ô tìm kiếm trên header (FR-CAT-06): từ khoá 2–100 ký tự, rỗng nghĩa là bỏ tìm kiếm. Tìm từ đây là
 * tìm mới, nên bỏ các bộ lọc đang chọn ở trang danh sách.
 */
export function HeaderSearch({ label = 'Tìm sản phẩm' }: { label?: string }) {
  const hintId = useId()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const current = pathname === productListPath() ? (params.get('q') ?? '') : ''
  const [tooShort, setTooShort] = useState(false)
  // Chữ đang gõ, chỉ để gợi ý; rỗng là đóng gợi ý
  const [typed, setTyped] = useState('')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const q = readText(new FormData(event.currentTarget), 'q')
    setTooShort(q.length === 1)
    setTyped('')
    if (q.length !== 1) void navigate(productListPath({ q }))
  }

  return (
    <form
      role="search"
      onSubmit={submit}
      className="relative"
      onKeyDown={(event) => event.key === 'Escape' && setTyped('')}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setTyped('')}
    >
      <label className="flex h-10 cursor-text items-center gap-2 rounded-full bg-neutral-100 px-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus hover:bg-neutral-200 motion-safe:transition-colors">
        <Icon name="search" />
        <span className="sr-only">{label}</span>
        {/* key: đổi từ khoá trên URL (Back, bấm liên kết) thì ô hiện đúng từ khoá mới */}
        <TextInput
          look="bare"
          key={current}
          name="q"
          type="search"
          maxLength={100}
          defaultValue={current}
          onChange={(event) => setTyped(event.currentTarget.value.trim())}
          placeholder="Tìm kiếm"
          aria-describedby={tooShort ? hintId : undefined}
          className="w-full md:w-36"
        />
      </label>
      {typed !== '' && <SearchSuggestions q={typed} onPick={() => setTyped('')} />}
      {tooShort && (
        <p
          id={hintId}
          role="status"
          className="absolute top-full right-0 z-10 mt-2 rounded-full bg-ink px-3 py-1 text-xs text-white"
        >
          Nhập ít nhất 2 ký tự
        </p>
      )}
    </form>
  )
}
