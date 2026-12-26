import { pino, type DestinationStream, type Logger } from 'pino'
import { config } from '../../config.ts'
import { activeTraceId } from './trace.ts'

// docs/08-operations.md mục 4: không bao giờ ghi mật khẩu, token, cookie ra log.
const REDACT_PATHS = ['*.password', '*.token', '*.refreshToken', '*.accessToken']

/**
 * Logger với cùng cấu hình che bí mật. `destination` để test đọc lại từng dòng log
 * (TC-SEC-06); bỏ trống thì ghi ra stdout.
 */
export function createLogger(destination?: DestinationStream, level = config.LOG_LEVEL): Logger {
  const options = {
    level,
    redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
    mixin: () => {
      const traceId = activeTraceId()
      return traceId === undefined ? {} : { trace_id: traceId }
    },
  }
  if (destination !== undefined) return pino(options, destination)
  return pino({
    ...options,
    ...(config.NODE_ENV === 'development' && {
      transport: { target: 'pino-pretty', options: { translateTime: 'SYS:HH:MM:ss.l' } },
    }),
  })
}

export const logger: Logger = createLogger()
