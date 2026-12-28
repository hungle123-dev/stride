import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'

export interface BackupFile {
  name: string
  path: string
  size: number
  modifiedAt: number
}

const DAILY_BACKUP = /^stride-\d{4}-\d{2}-\d{2}\.dump$/

/** Bản sao lưu đã ghi xong mới nhất trong `dir`; chưa có bản nào thì `undefined`. */
export async function newestBackup(dir: string): Promise<BackupFile | undefined> {
  // Chỉ tính bản sao lưu hằng ngày: một file dump tay không được che việc sao lưu đang hỏng.
  // File đang ghi dở mang đuôi .tmp nên cũng không được tính
  const names = (await readdir(dir)).filter((name) => DAILY_BACKUP.test(name))
  const files = await Promise.all(
    names.map(async (name) => {
      const path = join(dir, name)
      const { size, mtimeMs } = await stat(path)
      return { name, path, size, modifiedAt: mtimeMs }
    }),
  )
  return files.toSorted((a, b) => b.modifiedAt - a.modifiedAt)[0]
}

/** Tuổi (giây) của bản sao lưu mới nhất trong `dir`; chưa có bản nào thì `undefined`. */
export async function newestBackupAgeSeconds(dir: string, now: Date): Promise<number | undefined> {
  const file = await newestBackup(dir)
  return file === undefined ? undefined : (now.getTime() - file.modifiedAt) / 1000
}
