import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const apiDir = fileURLToPath(new URL('../../..', import.meta.url))

describe('server startup', () => {
  it('NFR-10: refuses to start without DATABASE_URL and names it', () => {
    const { DATABASE_URL: _omitted, ...env } = process.env

    const result = spawnSync('pnpm', ['exec', 'tsx', 'src/server.ts'], {
      cwd: apiDir,
      env,
      encoding: 'utf8',
      timeout: 20_000,
      shell: process.platform === 'win32',
    })

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('DATABASE_URL: bị thiếu')
  })
})
