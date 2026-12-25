import express from 'express'
import { describe, expect, it } from 'vitest'
import { listen } from '../../../src/shared/infra/http-server.ts'

describe('listen', () => {
  it('NFR-04: keeps idle connections open longer than Nginx does', () => {
    const server = listen(express(), 0)
    server.close()

    // Nginx giữ kết nối tới upstream 60 giây; API đóng trước thì Nginx gửi vào kết nối đã đóng
    expect(server.keepAliveTimeout).toBeGreaterThan(60_000)
    expect(server.headersTimeout).toBeGreaterThan(server.keepAliveTimeout)
  })
})
