import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeUser } from '../../support/factories.ts'

const storage = vi.hoisted(() => ({ current: null as object | null }))
vi.mock('../../../src/config.ts', async (original) => ({
  ...(await original<typeof import('../../../src/config.ts')>()),
  get IMAGE_STORAGE() {
    return storage.current
  },
}))

const app = createApp()

beforeEach(async () => {
  storage.current = null
  await resetDatabase()
})
afterAll(async () => {
  await prisma.$disconnect()
})

async function signIn() {
  const user = await makeUser({ role: 'SALES' })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role: 'SALES' }, new Date())}`
  const status = () => request(app).get('/api/v1/admin/uploads').set('Authorization', auth)
  const upload = (body: object) =>
    request(app).post('/api/v1/admin/uploads').set('Authorization', auth).send(body)
  return { status, upload }
}

const PHOTO = { contentType: 'image/webp', size: 120_000 }

describe('admin image uploads', () => {
  it('FR-ADM-17: says uploading is off until storage is configured', async () => {
    const { status, upload } = await signIn()

    expect((await status()).body).toEqual({ enabled: false })
    const res = await upload(PHOTO)
    expect([res.status, res.body.code]).toEqual([503, 'UPLOAD_UNAVAILABLE'])
  })

  it('FR-ADM-17: signs a short-lived link for exactly the declared type and size', async () => {
    storage.current = {
      accountId: 'acc',
      bucket: 'images',
      accessKeyId: 'key',
      secretAccessKey: 'secret',
      publicUrl: 'https://img.example.com',
    }
    const { upload } = await signIn()

    const res = await upload(PHOTO)

    expect(res.status).toBe(201)
    const url = new URL(res.body.uploadUrl)
    expect(url.host).toBe('acc.r2.cloudflarestorage.com')
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300')
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toBe('content-length;content-type;host')
    expect(res.body.publicUrl).toMatch(/^https:\/\/img\.example\.com\/products\/[\w-]+\.webp$/)
    expect(url.pathname).toBe(`/images${new URL(res.body.publicUrl).pathname}`)
  })

  it('FR-ADM-17: refuses other file types and files over 2 MB', async () => {
    const { upload } = await signIn()

    const svg = await upload({ contentType: 'image/svg+xml', size: 100 })
    const big = await upload({ contentType: 'image/png', size: 3_000_000 })

    expect([svg.status, big.status]).toEqual([400, 400])
  })
})
