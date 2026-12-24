import { z } from 'zod'
import { pagingShape } from './query.schema.ts'

export { productSlugParamsSchema as favoriteParamsSchema } from './product.schema.ts'

export const favoriteListQuerySchema = z.strictObject(pagingShape)
