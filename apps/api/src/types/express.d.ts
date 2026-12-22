// Trường do middleware gắn vào request.
declare global {
  namespace Express {
    interface Request {
      /** Gắn bởi middlewares/request-id.ts. */
      requestId: string
    }
  }
}

export {}
