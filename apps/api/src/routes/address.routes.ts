import { Router } from 'express'
import {
  deleteAddress,
  getAddresses,
  patchAddress,
  postAddress,
} from '../controllers/address.controller.ts'
import { authenticate } from '../middlewares/authenticate.ts'

export const addressRouter: Router = Router()

addressRouter.get('/me/addresses', authenticate, getAddresses)
addressRouter.post('/me/addresses', authenticate, postAddress)
addressRouter.patch('/me/addresses/:id', authenticate, patchAddress)
addressRouter.delete('/me/addresses/:id', authenticate, deleteAddress)
