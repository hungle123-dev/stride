import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '@/testing/mocks/fake-api.ts'
import { renderApp } from '@/testing/render.tsx'

vi.mock('@/app/routes/home-page.tsx', () => ({
  HomePage: () => {
    throw new Error('trang hỏng')
  },
}))

afterEach(() => {
  vi.restoreAllMocks()
})

describe('unexpected error', () => {
  it('NFR-06: says so in Vietnamese and offers a reload', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fakeApi({})

    renderApp('/')

    expect(await screen.findByRole('button', { name: 'Tải lại trang' })).toBeInTheDocument()
  })
})
