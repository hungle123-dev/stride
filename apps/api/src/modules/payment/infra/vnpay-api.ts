import { networkInterfaces } from 'node:os'

const TIMEOUT_MS = 10_000

/**
 * Gọi API giao dịch của VNPay (`querydr`). Ném lỗi khi không gọi được, để người gọi thử lại
 * lần sau. Mọi giá trị đổi thành chuỗi, vì chữ ký VNPay tính trên chuỗi.
 */
export async function postVnpayApi(
  url: string,
  body: Record<string, string>,
): Promise<Record<string, string>> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`VNPay API trả HTTP ${response.status}`)
  const json: unknown = await response.json()
  if (typeof json !== 'object' || json === null) throw new Error('VNPay API trả dữ liệu lạ')
  return Object.fromEntries(
    Object.entries(json).map(([name, value]) => [
      name,
      value === null || value === undefined ? '' : String(value),
    ]),
  )
}

/** IPv4 của máy chủ, VNPay đòi ở `vnp_IpAddr` của `querydr`. */
export function serverIpv4(): string {
  const addresses = Object.values(networkInterfaces()).flat()
  const external = addresses.find((address) => address?.family === 'IPv4' && !address.internal)
  return external?.address ?? '127.0.0.1'
}
