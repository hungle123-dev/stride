import { describe, expect, it } from 'vitest'
import { openApiDocument, routeDocs, routeGroups } from '../../../src/openapi.ts'

const routes = routeGroups.flatMap((group) => group.routes)

describe('OpenAPI', () => {
  it('INF-43: every route declares its input', () => {
    const served = routes.map(({ method, path }) => `${method} ${path}`)

    expect(served.toSorted()).toEqual(Object.keys(routeDocs).toSorted())
  })

  it('INF-43: docs/openapi.json matches the code', async () => {
    // Đổi API thì chạy `pnpm --filter api exec vitest run openapi -u` rồi commit file
    const document = `${JSON.stringify(openApiDocument(), null, 2)}\n`

    await expect(document).toMatchFileSnapshot('../../../../../docs/openapi.json')
  })
})
