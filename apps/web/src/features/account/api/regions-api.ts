export interface Province {
  name: string
  wards: string[]
}

/** File tĩnh trong `public/dia-gioi/`: 34 tỉnh, thành và phường, xã (sau 1/7/2025). */
export const REGIONS_PATH = '/dia-gioi/don-vi-hanh-chinh.json'

export async function fetchRegions(signal?: AbortSignal): Promise<Province[]> {
  const response = await fetch(REGIONS_PATH, { signal: signal ?? null })
  if (!response.ok) throw new Error(`Không tải được danh sách địa giới: ${response.status}`)
  return (await response.json()) as Province[]
}
