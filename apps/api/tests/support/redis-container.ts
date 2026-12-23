import { RedisContainer, type StartedRedisContainer } from '@testcontainers/redis'
import type { TestProject } from 'vitest/node'

declare module 'vitest' {
  export interface ProvidedContext {
    redisUrl: string
  }
}

let container: StartedRedisContainer | undefined

/** Redis riêng cho mỗi lần chạy integration test, cùng phiên bản với compose.yaml. */
export async function setup(project: TestProject): Promise<void> {
  container = await new RedisContainer('redis:8-alpine').start()
  project.provide('redisUrl', container.getConnectionUrl())
}

export async function teardown(): Promise<void> {
  await container?.stop()
}
