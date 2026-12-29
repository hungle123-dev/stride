import { inject } from 'vitest'

// Chạy trước khi file test import code của app, vì config.ts kiểm tra env ngay khi được import.
const databaseUrl = inject('databaseUrl') as string | undefined
const redisUrl = inject('redisUrl') as string | undefined

process.env['NODE_ENV'] = 'test'
process.env['LOG_LEVEL'] ??= 'silent'
// Mọi request của test đến từ 127.0.0.1; giới hạn chung có test riêng với ngưỡng nhỏ
process.env['RATE_LIMIT_PER_MINUTE'] ??= '1000000'
process.env['JWT_SECRET'] ??= 'test-only-secret-test-only-secret-test-only'
process.env['TOTP_ENCRYPTION_KEY'] ??= Buffer.alloc(32, 7).toString('base64')
// Unit test không kết nối database: PrismaClient chỉ mở kết nối ở câu truy vấn đầu tiên.
process.env['DATABASE_URL'] = databaseUrl ?? 'postgresql://unit:unit@127.0.0.1:1/unit'
// Unit test không có Redis; chỉ worker mở kết nối, API không bao giờ dùng biến này.
// Việc app không được làm (xoá sạch bảng, tạo trigger giả lỗi) thì test dùng vai chủ
process.env['OWNER_DATABASE_URL'] = inject('ownerDatabaseUrl') as string | undefined
process.env['REDIS_URL'] = redisUrl ?? 'redis://127.0.0.1:1'
// Test không gửi email thật: service nhận `send` giả. Cổng 1 luôn đóng, nên SMTP thật thì lỗi ngay.
process.env['SMTP_URL'] = 'smtp://127.0.0.1:1'
