import type { RequestHandler } from 'express'
import { parseInput } from '../../../shared/http/validate.ts'
import * as uploadService from '../services/upload.service.ts'
import { imageUploadSchema } from './upload.schema.ts'

export const getUploadStatus: RequestHandler = (_req, res) => {
  res.json({ enabled: uploadService.isUploadEnabled() })
}

export const postImageUpload: RequestHandler = async (req, res) => {
  const input = parseInput(imageUploadSchema, req.body)
  res.status(201).json(await uploadService.createImageUpload(input))
}
