import { useEffect, useId } from 'react'

/** Các form đang sửa dở. Router chỉ cho một blocker, nên mọi form ghi chung vào đây. */
const dirty = new Set<string>()

export const hasUnsaved = () => dirty.size > 0

export function useUnsaved(isDirty: boolean): void {
  const id = useId()
  useEffect(() => {
    if (!isDirty) return
    dirty.add(id)
    return () => void dirty.delete(id)
  }, [id, isDirty])
}
