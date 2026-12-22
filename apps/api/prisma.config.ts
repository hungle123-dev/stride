import { existsSync } from 'node:fs'
import { defineConfig } from 'prisma/config'

// Prisma CLI không tự đọc .env; app đọc qua `node --env-file`, còn CLI đọc ở đây.
const envFile = new URL('../../.env', import.meta.url)
if (existsSync(envFile)) process.loadEnvFile(envFile)

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // `prisma generate` không cần URL; các lệnh migrate thì báo lỗi rõ nếu thiếu.
    url: process.env['DATABASE_URL'] ?? '',
  },
})
