import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { RequestHandler } from 'express'
import { parseInput } from '../../../shared/http/validate.ts'
import * as exportService from '../services/export.service.ts'
import { exportRangeQuerySchema, type ExportRangeQuery } from './export.schema.ts'

const download =
  (name: string, rows: (range: ExportRangeQuery) => AsyncGenerator<string>): RequestHandler =>
  async (req, res) => {
    const range = parseInput(exportRangeQuerySchema, req.query)
    res.attachment(`${name}-${range.from}-${range.to}.csv`)
    await pipeline(Readable.from(rows(range)), res)
  }

export const getOrderExport = download('don-hang', exportService.exportOrders)
export const getRevenueExport = download('doanh-thu', exportService.exportRevenue)
