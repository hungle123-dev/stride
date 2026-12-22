import { inject } from 'vitest'

// Chạy trước khi file test import code của app, vì config.ts kiểm tra env ngay khi được import.
const databaseUrl = inject('databaseUrl') as string | undefined

process.env['NODE_ENV'] = 'test'
process.env['LOG_LEVEL'] ??= 'silent'
process.env['JWT_SECRET'] ??= 'test-only-secret-test-only-secret-test-only'
// Unit test không kết nối database: PrismaClient chỉ mở kết nối ở câu truy vấn đầu tiên.
process.env['DATABASE_URL'] = databaseUrl ?? 'postgresql://unit:unit@127.0.0.1:1/unit'
