import { logger } from '../../../shared/infra/logger.ts'
import { afterCall, CLOSED_CIRCUIT, isCircuitOpen } from '../models/circuit-breaker.ts'

/** Ngắt mạch nằm trong bộ nhớ của tiến trình: khởi động lại thì thử gọi từ đầu. */
export function createGatewayCircuit() {
  let circuit = CLOSED_CIRCUIT
  return {
    /** true: đừng gọi cổng lúc này. */
    isOpen: (now: Date): boolean => isCircuitOpen(circuit, now),
    record(succeeded: boolean, now: Date): void {
      circuit = afterCall(circuit, succeeded, now)
      if (circuit.openedAt === now)
        logger.warn({ failures: circuit.failures }, 'payment gateway circuit open')
    },
  }
}
