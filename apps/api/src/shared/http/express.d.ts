import type { AccessClaims } from '../infra/tokens.ts'

// Trường do middleware gắn vào request.
declare global {
  namespace Express {
    interface Request {
      /** Gắn bởi shared/http/request-id.ts. */
      requestId: string
      /** Gắn bởi shared/http/authenticate.ts; chỉ có trên route đã qua `authenticate`. */
      auth?: AccessClaims
    }
  }
}

export {}
