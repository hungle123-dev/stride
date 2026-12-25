import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { fakeAdmin, sampleColorway, sampleProduct } from '@/testing/mocks/fake-admin.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

describe('admin image upload', () => {
  it('FR-ADM-17: sends the file to storage and puts its address in the image list', async () => {
    fakeAdmin({
      products: [sampleProduct(1, { colorways: [sampleColorway(1)] })],
      override: ({ path, method }) => {
        if (path !== '/admin/uploads') return undefined
        const link = { uploadUrl: 'https://r2.test/put', publicUrl: 'https://img.test/a.webp' }
        return Response.json(method === 'POST' ? link : { enabled: true })
      },
    })
    const server = vi.mocked(globalThis.fetch)
    const api = server.getMockImplementation()!
    server.mockImplementation((input, init) =>
      String(input) === 'https://r2.test/put'
        ? Promise.resolve(new Response(null, { status: 200 }))
        : api(input, init),
    )
    renderApp('/admin/san-pham/p1')
    const ui = userEvent.setup()

    const file = new File(['x'], 'a.webp', { type: 'image/webp' })
    await ui.upload(await screen.findByLabelText('Tải ảnh lên'), file)

    expect(await screen.findByDisplayValue('https://img.test/a.webp')).toBeInTheDocument()
    expect(server).toHaveBeenCalledWith(
      'https://r2.test/put',
      expect.objectContaining({ method: 'PUT', body: file }),
    )
  })
})
