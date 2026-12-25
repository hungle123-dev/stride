import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as taxonomyService from '../services/taxonomy-admin.service.ts'
import {
  createCategorySchema,
  createSportSchema,
  taxonomyIdParamsSchema,
  updateCategorySchema,
  updateSportSchema,
} from './taxonomy-admin.schema.ts'

export const getAdminCategories: RequestHandler = async (_req, res) => {
  res.json({ data: await taxonomyService.listAdminCategories() })
}

export const postAdminCategory: RequestHandler = async (req, res) => {
  const input = parseInput(createCategorySchema, req.body)
  res.status(201).json(await taxonomyService.createCategory(input, authOf(req).userId))
}

export const patchAdminCategory: RequestHandler = async (req, res) => {
  const { id } = parseInput(taxonomyIdParamsSchema, req.params)
  const input = parseInput(updateCategorySchema, req.body)
  res.json(await taxonomyService.updateCategory(id, input, authOf(req).userId))
}

export const getAdminSports: RequestHandler = async (_req, res) => {
  res.json({ data: await taxonomyService.listAdminSports() })
}

export const postAdminSport: RequestHandler = async (req, res) => {
  const input = parseInput(createSportSchema, req.body)
  res.status(201).json(await taxonomyService.createSport(input, authOf(req).userId))
}

export const patchAdminSport: RequestHandler = async (req, res) => {
  const { id } = parseInput(taxonomyIdParamsSchema, req.params)
  const input = parseInput(updateSportSchema, req.body)
  res.json(await taxonomyService.updateSport(id, input, authOf(req).userId))
}
