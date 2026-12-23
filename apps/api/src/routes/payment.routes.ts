import { Router } from 'express'
import { getVnpayIpn } from '../controllers/payment.controller.ts'

export const paymentRouter: Router = Router()

// VNPay gọi từ máy chủ của họ, không có phiên đăng nhập: chữ ký thay cho xác thực (BR-15)
paymentRouter.get('/payments/vnpay/ipn', getVnpayIpn)
