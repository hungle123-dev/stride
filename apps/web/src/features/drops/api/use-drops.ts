import { useQuery } from '@tanstack/react-query'
import { fetchDrops } from './drops-api.ts'

const dropKeys = { all: ['drops'] as const }
/** Đang mở thì hỏi lại để khách thấy size vừa hết hay vừa được trả lại */
const REFRESH_MS = 5000

export function useDrops() {
  return useQuery({
    queryKey: dropKeys.all,
    queryFn: ({ signal }) => fetchDrops(signal),
    refetchInterval: (query) => {
      const drops = query.state.data
      const open = drops?.data.some((drop) => drop.opensAt <= drops.now)
      return open ? REFRESH_MS : false
    },
  })
}
