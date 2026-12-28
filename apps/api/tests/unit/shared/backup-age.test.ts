import { once } from 'node:events'
import { mkdtemp, rm, utimes, writeFile } from 'node:fs/promises'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { newestBackupAgeSeconds } from '../../../src/shared/infra/backup-age.ts'
import { registerWorkerMetrics, startMetricsServer } from '../../../src/shared/infra/metrics.ts'

const NOW = new Date('2026-12-25T08:00:00Z')
let dir: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'backup-'))
})
afterEach(() => rm(dir, { recursive: true }))

async function file(name: string, hoursAgo: number) {
  const path = join(dir, name)
  await writeFile(path, '')
  const at = new Date(NOW.getTime() - hoursAgo * 3_600_000)
  await utimes(path, at, at)
}

describe('newestBackupAgeSeconds', () => {
  it('INF-30: measures the newest finished backup, ignoring one still being written', async () => {
    await file('stride-2026-12-23.dump', 48)
    await file('stride-2026-12-24.dump', 24)
    await file('stride-2026-12-25.dump.tmp', 0)
    await file('tay.dump', 1)
    await file('predeploy.dump', 1)

    expect(await newestBackupAgeSeconds(dir, NOW)).toBe(24 * 3600)
  })

  it('INF-30: reports nothing when there is no backup, so the alert sees missing data', async () => {
    expect(await newestBackupAgeSeconds(dir, NOW)).toBeUndefined()
  })
})

describe('backup_age_seconds', () => {
  it('INF-30: has no sample when unknown, rather than 0 which would read as just backed up', async () => {
    let age: number | undefined = 90
    registerWorkerMetrics({
      queueJobs: () => Promise.resolve({}),
      outboxLagSeconds: () => Promise.resolve(0),
      backupAgeSeconds: () => Promise.resolve(age),
      offsiteBackupAgeSeconds: () => Promise.resolve(Infinity),
    })
    const server = startMetricsServer(0, '127.0.0.1')
    await once(server, 'listening')
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/metrics`
    const scrape = async () => (await fetch(url)).text()

    expect(await scrape()).toMatch(/^backup_age_seconds(\{[^}]*\})? 90$/m)

    // Chưa có bản nào ở ngoài máy: vô hạn, để ngưỡng cảnh báo bắt được
    expect(await scrape()).toMatch(/^backup_offsite_age_seconds(\{[^}]*\})? \+Inf$/m)

    age = undefined
    expect(await scrape()).not.toMatch(/^backup_age_seconds[ {]/m)
    server.close()
  })
})
