import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as exportService from '../services/export.service.ts'
import { exportRangeQuerySchema, type ExportRangeQuery } from './export.schema.ts'

const download =
  (
    report: 'orders' | 'revenue',
    name: string,
    rows: (range: ExportRangeQuery) => AsyncGenerator<string>,
  ): RequestHandler =>
  async (req, res) => {
    const range = parseInput(exportRangeQuerySchema, req.query)
    // Ghi trước khi gửi byte nào: ghi không được thì không có file
    await exportService.recordExport(report, range, authOf(req).userId)
    res.attachment(`${name}-${range.from}-${range.to}.csv`)
    await pipeline(Readable.from(rows(range)), res)
  }

export const getOrderExport = download('orders', 'don-hang', exportService.exportOrders)
export const getRevenueExport = download('revenue', 'doanh-thu', exportService.exportRevenue)
