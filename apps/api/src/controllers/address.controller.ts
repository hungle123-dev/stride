import type { RequestHandler } from 'express'
import { authOf } from '../middlewares/authenticate.ts'
import * as addressService from '../services/address.service.ts'
import { parseInput } from '../utils/validate.ts'
import {
  addressIdParamsSchema,
  createAddressSchema,
  updateAddressSchema,
} from '../validators/address.schema.ts'

export const getAddresses: RequestHandler = async (req, res) => {
  res.json({ data: await addressService.listAddresses(authOf(req).userId) })
}

export const postAddress: RequestHandler = async (req, res) => {
  const input = parseInput(createAddressSchema, req.body)
  res.status(201).json(await addressService.createAddress(authOf(req).userId, input))
}

export const patchAddress: RequestHandler = async (req, res) => {
  const { id } = parseInput(addressIdParamsSchema, req.params)
  const input = parseInput(updateAddressSchema, req.body)
  res.json(await addressService.updateAddress({ userId: authOf(req).userId, id, input }))
}

export const deleteAddress: RequestHandler = async (req, res) => {
  const { id } = parseInput(addressIdParamsSchema, req.params)
  await addressService.deleteAddress(authOf(req).userId, id)
  res.status(204).end()
}
