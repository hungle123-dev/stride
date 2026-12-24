import { Router } from 'express'
import { authenticate } from '../../../shared/http/authenticate.ts'
import { deleteAddress, getAddresses, patchAddress, postAddress } from './address.controller.ts'

export const addressRouter: Router = Router()

addressRouter.get('/me/addresses', authenticate, getAddresses)
addressRouter.post('/me/addresses', authenticate, postAddress)
addressRouter.patch('/me/addresses/:id', authenticate, patchAddress)
addressRouter.delete('/me/addresses/:id', authenticate, deleteAddress)
