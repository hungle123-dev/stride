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
