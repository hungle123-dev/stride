import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeUser } from '../../support/factories.ts'

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

const address = (userId: string, isDefault: boolean) => ({
  userId,
  recipientName: 'Nguyễn Văn A',
  phone: '0900000000',
  province: 'Hà Nội',
  district: 'Ba Đình',
  ward: 'Phúc Xá',
  street: '1 Hồng Hà',
  isDefault,
})

describe('account constraints', () => {
  it('FR-AUTH-01: rejects the same email in a different case', async () => {
    await makeUser({ email: 'an@example.com' })

    await expect(makeUser({ email: 'AN@Example.COM' })).rejects.toThrow()
    expect(await prisma.user.findUnique({ where: { email: 'An@EXAMPLE.com' } })).not.toBeNull()
  })

  it('FR-AUTH-07: a new user is a CUSTOMER by default', async () => {
    expect((await makeUser()).role).toBe('CUSTOMER')
  })

  it('FR-AUTH-06: allows only one default address per user', async () => {
    const user = await makeUser()
    await prisma.address.create({ data: address(user.id, true) })
    await prisma.address.create({ data: address(user.id, false) })

    await expect(prisma.address.create({ data: address(user.id, true) })).rejects.toThrow()
    // Người khác vẫn có địa chỉ mặc định riêng
    const other = await makeUser()
    await expect(prisma.address.create({ data: address(other.id, true) })).resolves.toBeDefined()
  })

  it('FR-AUTH-01: rejects a blank full name and an email without @', async () => {
    await expect(makeUser({ fullName: '   ' })).rejects.toThrow()
    await expect(makeUser({ email: 'khong-co-a-cong' })).rejects.toThrow()
  })
})
