import { Router } from 'express'
import { getHealth, getReadiness } from '../controllers/health.controller.ts'

export const healthRouter: Router = Router()

healthRouter.get('/healthz', getHealth)
healthRouter.get('/readyz', getReadiness)
