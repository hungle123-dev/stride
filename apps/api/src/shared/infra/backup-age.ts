import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'

/** Tuổi (giây) của bản sao lưu mới nhất trong `dir`; chưa có bản nào thì `undefined`. */
export async function newestBackupAgeSeconds(dir: string, now: Date): Promise<number | undefined> {
  // File đang ghi dở mang đuôi .tmp nên không được tính
  const names = (await readdir(dir)).filter((name) => name.endsWith('.dump'))
  if (names.length === 0) return undefined
  const times = await Promise.all(names.map(async (name) => (await stat(join(dir, name))).mtimeMs))
  return (now.getTime() - Math.max(...times)) / 1000
}
