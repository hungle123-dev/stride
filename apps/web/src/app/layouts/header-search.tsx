import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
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

  const input = useSyncedValue(current)

  const dismiss = () => {
    setTooShort(false)
    setTyped('')
  }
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
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) dismiss()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') dismiss()
      }}
    >
      <label className="search-field flex h-10 cursor-text items-center gap-2 rounded-full bg-neutral-100 px-3 hover:bg-neutral-200 motion-safe:transition-colors">
        <Icon name="search" />
        <span className="sr-only">{label}</span>
        <TextInput
          ref={input}
          look="bare"
          name="q"
          type="search"
          maxLength={100}
          defaultValue={current}
          onChange={(event) => {
            setTooShort(false)
            setTyped(event.currentTarget.value.trim())
          }}
          placeholder="Tìm kiếm"
          aria-describedby={tooShort ? hintId : undefined}
          className="w-full"
        />
      </label>
      {typed !== '' && <SearchSuggestions q={typed} onPick={() => setTyped('')} />}
      {tooShort && <SearchHint id={hintId} />}
    </form>
  )
}

/** Đổi từ khoá trên URL (Back, bấm liên kết) thì ô hiện đúng, mà không dựng lại ô (mất focus sau Enter). */
function useSyncedValue(value: string) {
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (input.current) input.current.value = value
  }, [value])
  return input
}

function SearchHint({ id }: { id: string }) {
  return (
    <p
      id={id}
      role="status"
      className="absolute top-full right-0 z-10 mt-2 rounded-md bg-ink px-3 py-2 text-xs text-white"
    >
      Nhập ít nhất 2 ký tự
    </p>
  )
}
