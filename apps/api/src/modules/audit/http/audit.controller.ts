import type { RequestHandler } from 'express'
import { parseInput } from '../../../shared/http/validate.ts'
import * as auditService from '../services/audit.service.ts'
import { auditLogListQuerySchema } from './audit.schema.ts'

export const getAuditLogs: RequestHandler = async (req, res) => {
  res.json(await auditService.listAuditLogs(parseInput(auditLogListQuerySchema, req.query)))
}
