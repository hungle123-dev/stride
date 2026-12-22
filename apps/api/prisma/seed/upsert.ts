import type { PrismaClient } from '../../src/generated/prisma/client.ts'

type Tx = Pick<PrismaClient, '$executeRawUnsafe'>

export interface TableSpec {
  name: string
  /** Cột → kiểu PostgreSQL, theo thứ tự trong câu INSERT. */
  columns: Record<string, string>
  conflict: readonly string[]
}

export type Row = Record<string, unknown>

// Mỗi lô gửi một tham số JSON; 5.000 dòng giữ câu lệnh dưới vài MB.
const BATCH_SIZE = 5000

/**
 * Chèn hoặc cập nhật theo lô bằng `INSERT … ON CONFLICT DO UPDATE`.
 * Tên bảng và cột lấy từ TableSpec viết trong code, không từ đầu vào người dùng;
 * dữ liệu luôn đi qua tham số $1.
 */
export async function upsertRows(tx: Tx, table: TableSpec, rows: readonly Row[]): Promise<void> {
  const columns = Object.keys(table.columns)
  const list = columns.map((column) => `"${column}"`).join(', ')
  const recordType = columns.map((column) => `"${column}" ${table.columns[column]}`).join(', ')
  const updates = columns
    .filter((column) => !table.conflict.includes(column))
    .map((column) => `"${column}" = EXCLUDED."${column}"`)
  const onConflict = updates.length > 0 ? `DO UPDATE SET ${updates.join(', ')}` : 'DO NOTHING'
  const conflict = table.conflict.map((column) => `"${column}"`).join(', ')

  const sql = `
    INSERT INTO "${table.name}" (${list})
    SELECT ${list} FROM jsonb_to_recordset($1::jsonb) AS t(${recordType})
    ON CONFLICT (${conflict}) ${onConflict}`

  for (let start = 0; start < rows.length; start += BATCH_SIZE) {
    await tx.$executeRawUnsafe(sql, JSON.stringify(rows.slice(start, start + BATCH_SIZE)))
  }
}
