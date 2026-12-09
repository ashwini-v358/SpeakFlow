import { z } from 'zod'

const titleSchema = z.string().trim().min(1, 'Title is required.').max(200)
const transcriptSchema = z.string().trim().min(1, 'Transcript text is required.')
const languageSchema = z.string().trim().min(1).max(64).nullable()
const durationSchema = z.number().int().min(0)

export const createTranscriptionSchema = z
  .object({
    title: titleSchema,
    transcriptText: transcriptSchema,
    language: languageSchema.optional(),
    duration: durationSchema.default(0),
  })
  .strict()

export const updateTranscriptionSchema = z
  .object({
    title: titleSchema.optional(),
    transcriptText: transcriptSchema.optional(),
    language: languageSchema.optional(),
    duration: durationSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field must be provided.',
  })

export const transcriptionIdSchema = z
  .object({ id: z.uuid('Transcription ID must be a valid UUID.') })
  .strict()

export const listTranscriptionsSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().max(200).optional(),
    language: z.string().trim().min(1).max(64).optional(),
  })
  .strict()
