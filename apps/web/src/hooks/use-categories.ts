import { useQuery } from '@tanstack/react-query'
import { fetchCategories } from '../api/categories.ts'

/** Cây danh mục ít đổi: giữ trong cache 5 phút trước khi tải lại. */
export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => fetchCategories(signal),
    staleTime: 5 * 60 * 1000,
  })
}
