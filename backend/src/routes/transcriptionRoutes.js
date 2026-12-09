import { Router } from 'express'
import {
  createTranscription,
  deleteTranscription,
  getTranscription,
  listTranscriptions,
  updateTranscription,
} from '../controllers/transcriptionController.js'
import { validateRequest } from '../middleware/validateRequest.js'
import {
  createTranscriptionSchema,
  listTranscriptionsSchema,
  transcriptionIdSchema,
  updateTranscriptionSchema,
} from '../validators/transcriptionSchemas.js'

const router = Router()

router.post('/', validateRequest(createTranscriptionSchema, 'body'), createTranscription)
router.get('/', validateRequest(listTranscriptionsSchema, 'query'), listTranscriptions)
router.get('/:id', validateRequest(transcriptionIdSchema, 'params'), getTranscription)
router.put(
  '/:id',
  validateRequest(transcriptionIdSchema, 'params'),
  validateRequest(updateTranscriptionSchema, 'body'),
  updateTranscription,
)
router.delete('/:id', validateRequest(transcriptionIdSchema, 'params'), deleteTranscription)

export default router
