import { Op } from 'sequelize'
import { Transcription } from '../config/database.js'
import { HttpError } from '../middleware/errorHandler.js'

function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&')
}

export async function createTranscription(request, response) {
  const transcription = await Transcription.create(response.locals.body)
  response.status(201).json({ data: transcription })
}

export async function listTranscriptions(request, response) {
  const { page, limit, search, language } = response.locals.query
  const where = {}

  if (search) {
    const pattern = `%${escapeLikePattern(search)}%`
    where[Op.or] = [
      { title: { [Op.iLike]: pattern } },
      { transcriptText: { [Op.iLike]: pattern } },
    ]
  }

  if (language) {
    where.language = { [Op.iLike]: escapeLikePattern(language) }
  }

  const { rows, count } = await Transcription.findAndCountAll({
    where,
    limit,
    offset: (page - 1) * limit,
    order: [['createdAt', 'DESC'], ['id', 'ASC']],
  })

  response.status(200).json({
    data: rows,
    pagination: {
      page,
      limit,
      totalItems: count,
      totalPages: Math.ceil(count / limit),
    },
  })
}

export async function getTranscription(request, response) {
  const { id } = response.locals.params
  const transcription = await Transcription.findByPk(id)
  if (!transcription) {
    throw new HttpError(404, 'Transcription not found.')
  }

  response.status(200).json({ data: transcription })
}

export async function updateTranscription(request, response) {
  const { id } = response.locals.params
  const transcription = await Transcription.findByPk(id)
  if (!transcription) {
    throw new HttpError(404, 'Transcription not found.')
  }

  await transcription.update(response.locals.body)
  response.status(200).json({ data: transcription })
}

export async function deleteTranscription(request, response) {
  const { id } = response.locals.params
  const transcription = await Transcription.findByPk(id)
  if (!transcription) {
    throw new HttpError(404, 'Transcription not found.')
  }

  await transcription.destroy()
  response.status(204).end()
}
