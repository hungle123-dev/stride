import { apiRequest } from '../../shared/api-client.ts'

export interface Sport {
  id: string
  name: string
  slug: string
}

export async function fetchSports(signal?: AbortSignal): Promise<Sport[]> {
  const body = await apiRequest<{ data: Sport[] }>('/sports', { signal })
  return body.data
}
