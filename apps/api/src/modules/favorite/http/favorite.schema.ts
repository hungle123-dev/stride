import { z } from 'zod'
import { pagingShape } from '../../../shared/http/query.schema.ts'

export { slugParamsSchema as favoriteParamsSchema } from '../../../shared/http/params.schema.ts'

export const favoriteListQuerySchema = z.strictObject(pagingShape)
