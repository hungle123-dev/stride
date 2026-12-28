import { Agent, get } from 'node:http'
import type { AddressInfo } from 'node:net'
import { setTimeout as sleep } from 'node:timers/promises'
import express from 'express'
import { describe, expect, it } from 'vitest'
import { closeGracefully, listen } from '../../../src/shared/infra/http-server.ts'

describe('closeGracefully', () => {
  it('INF-24: finishes while a keep-alive client keeps calling', async () => {
    const app = express().get('/', async (_req, res) => {
      await sleep(50)
      res.send('ok')
    })
    const server = listen(app, 0)
    await new Promise((resolve) => server.once('listening', resolve))
    const { port } = server.address() as AddressInfo
    // Như Nginx: giữ kết nối và gửi tiếp request trên đó
    const agent = new Agent({ keepAlive: true, maxSockets: 1 })
    const stopping = new AbortController()
    const statuses: number[] = []
    const client = (async () => {
      while (!stopping.signal.aborted) {
        await new Promise<void>((resolve) => {
          get({ port, agent }, (res) => {
            statuses.push(res.statusCode ?? 0)
            res.resume().on('end', resolve)
          }).on('error', () => resolve())
        })
      }
    })()
    await sleep(120)

    const closed = await Promise.race([closeGracefully(server).then(() => true), sleep(2_000)])
    stopping.abort()
    agent.destroy()
    await client

    expect(closed).toBe(true)
    expect(new Set(statuses)).toEqual(new Set([200]))
  })
})
