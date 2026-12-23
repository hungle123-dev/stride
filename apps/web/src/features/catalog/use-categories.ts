import { useQuery } from '@tanstack/react-query'
import { fetchCategories } from './categories-api.ts'

export const categoryKeys = {
  all: ['categories'] as const,
}

/** Cây danh mục ít đổi: giữ trong cache 5 phút trước khi tải lại. */
export function useCategories() {
  return useQuery({
    queryKey: categoryKeys.all,
    queryFn: ({ signal }) => fetchCategories(signal),
    staleTime: 5 * 60 * 1000,
  })
}
