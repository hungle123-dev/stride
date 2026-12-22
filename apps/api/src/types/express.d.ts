import type { AccessClaims } from '../utils/tokens.ts'

// Trường do middleware gắn vào request.
declare global {
  namespace Express {
    interface Request {
      /** Gắn bởi middlewares/request-id.ts. */
      requestId: string
      /** Gắn bởi middlewares/authenticate.ts; chỉ có trên route đã qua `authenticate`. */
      auth?: AccessClaims
    }
  }
}

export {}
