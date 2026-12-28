// Cửa duy nhất để phần ngoài module dùng module này (ADR-0019)
import { createVnpayGateway } from './infra/vnpay-gateway.ts'

/** Cổng đang dùng: đổi nhà cung cấp là đổi dòng này. */
export const paymentGateway = createVnpayGateway()

export {
  createGatewayCircuit,
  gatewayCircuit,
  type GatewayCircuit,
} from './infra/gateway-circuit.ts'
export { answerVnpayIpn, createVnpayGateway } from './infra/vnpay-gateway.ts'
export { vnpayIpnReply } from './models/vnpay.ts'
export type {
  GatewayOutcome,
  GatewayResult,
  LookupAnswer,
  PaymentGateway,
  SettleOutcome,
} from './models/gateway.ts'
