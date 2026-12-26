import { logger } from '../../../shared/infra/logger.ts'
import { vnpayCalls } from '../../../shared/infra/metrics.ts'
import { afterCall, CLOSED_CIRCUIT, isCircuitOpen } from '../models/circuit-breaker.ts'

export interface VnpayCircuit {
  /** true: đừng gọi VNPay lúc này. */
  isOpen(now: Date): boolean
  record(succeeded: boolean, now: Date): void
}

/** Trạng thái nằm trong bộ nhớ của tiến trình: khởi động lại thì thử gọi từ đầu. */
export function createVnpayCircuit(): VnpayCircuit {
  let circuit = CLOSED_CIRCUIT
  return {
    isOpen: (now) => {
      const open = isCircuitOpen(circuit, now)
      if (open) vnpayCalls.inc({ result: 'skipped' })
      return open
    },
    record: (succeeded, now) => {
      vnpayCalls.inc({ result: succeeded ? 'ok' : 'error' })
      circuit = afterCall(circuit, succeeded, now)
      if (circuit.openedAt === now)
        logger.warn({ failures: circuit.failures }, 'vnpay circuit open')
    },
  }
}

export const vnpayCircuit = createVnpayCircuit()
