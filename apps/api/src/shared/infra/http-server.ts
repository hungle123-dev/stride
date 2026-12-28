import type { Server } from 'node:http'
import type { Express } from 'express'

// Nginx giữ kết nối nhàn rỗi tới upstream 60 giây, Node mặc định đóng sau 5 giây. Nginx gửi đúng
// vào lúc Node đóng thì khách nhận 502, và POST không được gửi lại.
const KEEP_ALIVE_MS = 65_000

export function listen(app: Express, port: number, onListening?: () => void): Server {
  const server = app.listen(port, onListening)
  server.keepAliveTimeout = KEEP_ALIVE_MS
  server.headersTimeout = KEEP_ALIVE_MS + 1_000
  return server
}

/**
 * Ngừng nhận kết nối mới rồi chờ request đang dở xong. `server.close` không đóng kết nối keep-alive
 * đang bận, và Nginx gửi tiếp request trên đó: nên bảo khách đóng sau câu trả lời, và quét kết nối
 * rảnh tới khi hết.
 */
export async function closeGracefully(server: Server): Promise<void> {
  const closed = new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
  server.prependListener('request', (_req, res) => res.setHeader('Connection', 'close'))
  const sweep = setInterval(() => server.closeIdleConnections(), 100)
  try {
    await closed
  } finally {
    clearInterval(sweep)
  }
}
