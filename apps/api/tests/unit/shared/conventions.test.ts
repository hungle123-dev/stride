import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const src = path.resolve(import.meta.dirname, '../../../src')
const files = globSync('{modules/*,shared}/repositories/*.ts', { cwd: src })
const sources = files.map((file) => readFileSync(path.join(src, file), 'utf8')).join('\n')

// docs/10 mục 2.1
const VERBS =
  /^(find|count|insert|update|upsert|delete|lock|claim|release|has|revoke|expire|mark|consume|increment|decrement)([A-Z]|$)/
/** Công cụ cho repository khác, không phải truy vấn của một tài nguyên. */
const HELPERS = new Set([
  'definedOnly',
  'rethrowUniqueViolation',
  'runInTransaction',
  'matchesText',
  'pingDatabase',
  'wordCondition',
  'nameScore',
])

describe('repository conventions', () => {
  it('INF-40: names every query with one of the agreed verbs', () => {
    const names = [...sources.matchAll(/^export (?:async )?function (\w+)/gm)].map(
      (m) => m[1] ?? '',
    )

    expect(names.length).toBeGreaterThan(100)
    expect(names.filter((name) => !VERBS.test(name) && !HELPERS.has(name))).toEqual([])
  })

  it('INF-40: locks rows with FOR NO KEY UPDATE only', () => {
    expect(sources).not.toMatch(/\bFOR UPDATE\b/)
  })
})
