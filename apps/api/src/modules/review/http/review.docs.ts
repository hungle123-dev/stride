import type { RouteDocs } from '../../../shared/http/openapi.ts'
import { slugParamsSchema } from '../../../shared/http/params.schema.ts'
import {
  adminReviewListQuerySchema,
  reviewIdParamsSchema,
  reviewVisibilitySchema,
} from './review-admin.schema.ts'
import { reviewInputSchema, reviewListQuerySchema } from './review.schema.ts'

export const reviewDocs: RouteDocs = {
  'get /admin/reviews': { query: adminReviewListQuerySchema },
  'patch /admin/reviews/:id': { params: reviewIdParamsSchema, body: reviewVisibilitySchema },
  'get /products/:slug/reviews/me': { params: slugParamsSchema },
  'put /products/:slug/reviews/me': { params: slugParamsSchema, body: reviewInputSchema },
  'delete /products/:slug/reviews/me': { params: slugParamsSchema },
  'get /products/:slug/reviews': { params: slugParamsSchema, query: reviewListQuerySchema },
}
