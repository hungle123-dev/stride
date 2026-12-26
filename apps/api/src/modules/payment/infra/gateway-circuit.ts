import { logger } from '../../../shared/infra/logger.ts'
import { gatewayCalls } from '../../../shared/infra/metrics.ts'
import { afterCall, CLOSED_CIRCUIT, isCircuitOpen } from '../models/circuit-breaker.ts'

export interface GatewayCircuit {
  /** true: đừng gọi cổng lúc này. */
  isOpen(now: Date): boolean
  record(succeeded: boolean, now: Date): void
}

/** Trạng thái nằm trong bộ nhớ của tiến trình: khởi động lại thì thử gọi từ đầu. */
export function createGatewayCircuit(): GatewayCircuit {
  let circuit = CLOSED_CIRCUIT
  return {
    isOpen: (now) => {
      const open = isCircuitOpen(circuit, now)
      if (open) gatewayCalls.inc({ result: 'skipped' })
      return open
    },
    record: (succeeded, now) => {
      gatewayCalls.inc({ result: succeeded ? 'ok' : 'error' })
      circuit = afterCall(circuit, succeeded, now)
      if (circuit.openedAt === now)
        logger.warn({ failures: circuit.failures }, 'payment gateway circuit open')
    },
  }
}

export const gatewayCircuit = createGatewayCircuit()
