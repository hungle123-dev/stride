import { useState } from 'react'
import type { AdminSku } from '@/features/admin/api/admin-products-api.ts'
import { useSession } from '@/features/auth/index.ts'

interface Draft {
  value: string
  version: number
}

function readDraft(key: string): Draft | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Draft | null
    if (typeof draft?.value === 'string' && Number.isInteger(draft.version)) return draft
  } catch {
    // Chế độ riêng tư có thể chặn bộ nhớ của tab.
  }
  return null
}

/** Bản nháp gắn với tài khoản, SKU và phiên bản lúc bắt đầu sửa, kể cả khi đổi trang. */
export function useStockDraft(sku: AdminSku) {
  const { user } = useSession()
  const key = 'stride:stock:' + user?.id + ':' + sku.id
  const [draft, setDraft] = useState(() => readDraft(key))
  const [temporary, setTemporary] = useState(false)

  function update(next: Draft | null) {
    setDraft(next)
    try {
      if (next) sessionStorage.setItem(key, JSON.stringify(next))
      else {
        // Một lần lưu cũ có thể hoàn tất sau khi mở lại SKU và nhập bản nháp khác.
        const stored = readDraft(key)
        if (stored?.value === draft?.value && stored?.version === draft?.version)
          sessionStorage.removeItem(key)
      }
      setTemporary(false)
    } catch {
      setTemporary(true)
    }
  }

  return { draft, temporary, update }
}
