import { mkdtemp, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createOffsiteBackup } from '../../../src/shared/infra/backup-offsite.ts'

const NOW = new Date('2026-12-26T08:00:00Z')
const SETTINGS = { accountId: 'acc', bucket: 'backups', accessKeyId: 'id', secretAccessKey: 'key' }
let dir: string
/** Vai R2: tên file → cỡ; `down` là mọi request đều lỗi. */
let bucket: Map<string, number>
let down: boolean
let puts: string[]

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'offsite-'))
  bucket = new Map()
  down = false
  puts = []
  vi.stubGlobal('fetch', async (request: Request) => {
    if (down) return new Response(null, { status: 403 })
    const name = new URL(request.url).pathname.replace('/backups/', '')
    if (request.method === 'PUT') {
      puts.push(name)
      bucket.set(name, (await request.arrayBuffer()).byteLength)
      return new Response(null, { status: 200 })
    }
    const size = bucket.get(name)
    return size === undefined
      ? new Response(null, { status: 404 })
      : new Response(null, { headers: { 'content-length': String(size) } })
  })
})
afterEach(async () => {
  vi.unstubAllGlobals()
  await rm(dir, { recursive: true })
})

async function dump(name: string, content: string, hoursAgo: number) {
  const path = join(dir, name)
  await writeFile(path, content)
  const at = new Date(NOW.getTime() - hoursAgo * 3_600_000)
  await utimes(path, at, at)
}

describe('createOffsiteBackup', () => {
  it('INF-30: uploads only the newest dump, and only once', async () => {
    await dump('stride-2026-12-24.dump', 'old', 48)
    await dump('stride-2026-12-25.dump', 'new', 24)
    const offsite = createOffsiteBackup(SETTINGS, dir)

    await offsite.sync()
    await offsite.sync()

    expect(puts).toEqual(['stride-2026-12-25.dump'])
    expect(offsite.ageSeconds(NOW)).toBe(24 * 3600)
  })

  it('INF-30: uploads again when the dump of the same day was rewritten', async () => {
    bucket.set('stride-2026-12-25.dump', 3)
    await dump('stride-2026-12-25.dump', 'longer', 1)

    await createOffsiteBackup(SETTINGS, dir).sync()

    expect(puts).toEqual(['stride-2026-12-25.dump'])
  })

  it('INF-30: an age that keeps growing when R2 refuses, infinite before the first copy', async () => {
    await dump('stride-2026-12-25.dump', 'new', 24)
    const offsite = createOffsiteBackup(SETTINGS, dir)
    down = true

    await expect(offsite.sync()).rejects.toThrow('403')
    expect(offsite.ageSeconds(NOW)).toBe(Infinity)

    down = false
    await offsite.sync()
    await dump('stride-2026-12-26.dump', 'next', 0)
    down = true
    await expect(offsite.sync()).rejects.toThrow('403')

    expect(offsite.ageSeconds(NOW)).toBe(24 * 3600)
  })
})
