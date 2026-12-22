import { apiGet } from '../../shared/api-client.ts'

export interface Sport {
  id: string
  name: string
  slug: string
}

export async function fetchSports(signal?: AbortSignal): Promise<Sport[]> {
  const body = await apiGet<{ data: Sport[] }>('/sports', signal ? { signal } : {})
  return body.data
}
