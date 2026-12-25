import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchTaxonomy,
  saveTaxonomy,
  type TaxonomyInput,
  type TaxonomyKind,
} from './admin-taxonomy-api.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
const taxonomyKey = (kind: TaxonomyKind) => ['me', 'admin', kind] as const

export function useTaxonomy(kind: TaxonomyKind) {
  return useQuery({
    queryKey: taxonomyKey(kind),
    queryFn: ({ signal }) => fetchTaxonomy(kind, signal),
  })
}

export function useSaveTaxonomy(kind: TaxonomyKind) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: TaxonomyInput & { id?: string }) => saveTaxonomy(kind, input),
    // Menu của cửa hàng giữ cache riêng theo tên `kind` (use-categories, use-sports)
    onSuccess: () =>
      Promise.all(
        [taxonomyKey(kind), [kind]].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      ),
  })
}
