import { useState } from 'react'
import { useLocation } from 'react-router'
import type { Notice } from '@/components/feedback/notice-text.tsx'

/** Kết quả thao tác ở đầu trang; đổi bộ lọc hay trang thì không còn đúng nữa nên bỏ. */
export function usePageNotice(): [Notice, (notice: Notice) => void] {
  const { search } = useLocation()
  const [shown, setShown] = useState<{ at: string; notice: Notice }>({ at: search, notice: null })
  return [shown.at === search ? shown.notice : null, (notice) => setShown({ at: search, notice })]
}
