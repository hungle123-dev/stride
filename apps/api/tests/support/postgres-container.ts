import { execFileSync } from 'node:child_process'
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql'
import type { TestProject } from 'vitest/node'

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string
    ownerDatabaseUrl: string
  }
}

let container: StartedPostgreSqlContainer | undefined

/**
 * Mỗi lần chạy integration test có một PostgreSQL 17 riêng, đã chạy đủ migration. App trong test
 * dùng vai `stride_app` như production (INF-70), nên thiếu quyền nào là test đỏ.
 */
export async function setup(project: TestProject): Promise<void> {
  container = await new PostgreSqlContainer('postgres:17-alpine').start()
  const ownerDatabaseUrl = container.getConnectionUri()

  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: ownerDatabaseUrl },
    stdio: 'pipe',
    shell: process.platform === 'win32',
  })
  execFileSync('pnpm', ['exec', 'prisma', 'db', 'execute', '--stdin'], {
    env: { ...process.env, DATABASE_URL: ownerDatabaseUrl },
    input: "ALTER ROLE stride_app LOGIN PASSWORD 'test'",
    shell: process.platform === 'win32',
  })

  const databaseUrl = new URL(ownerDatabaseUrl)
  databaseUrl.username = 'stride_app'
  databaseUrl.password = 'test'
  project.provide('databaseUrl', databaseUrl.href)
  project.provide('ownerDatabaseUrl', ownerDatabaseUrl)
}

export async function teardown(): Promise<void> {
  await container?.stop()
}
