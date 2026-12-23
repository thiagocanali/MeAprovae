import { createError, getRouterParam } from 'h3'
import { createNeonDataClient, getAuthenticatedUser } from '../../../../utils/neon-data'
import { isUuid } from '../../../../../shared/domain/common/uuid'

export default defineEventHandler(async (event) => {
  const user = await getAuthenticatedUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Entre para favoritar questões.' })

  const questionId = getRouterParam(event, 'id')
  if (!isUuid(questionId)) throw createError({ statusCode: 400, statusMessage: 'Questão inválida.' })

  const database = createNeonDataClient(event)
  const { error } = await database
    .from('student_question_favorites')
    .upsert({ user_id: user.id, question_id: questionId }, { onConflict: 'user_id,question_id', ignoreDuplicates: true })

  if (error) throw createError({ statusCode: 400, statusMessage: 'Não foi possível favoritar esta questão.' })
  return { favorited: true }
})
