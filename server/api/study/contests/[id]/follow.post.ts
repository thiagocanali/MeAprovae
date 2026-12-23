import { createError, getRouterParam } from 'h3'
import { createNeonDataClient, getAuthenticatedUser } from '../../../../utils/neon-data'
import { isUuid } from '../../../../../shared/domain/common/uuid'

export default defineEventHandler(async (event) => {
  const user = await getAuthenticatedUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Entre para acompanhar concursos.' })

  const contestId = getRouterParam(event, 'id')
  if (!isUuid(contestId)) throw createError({ statusCode: 400, statusMessage: 'Concurso inválido.' })

  const database = createNeonDataClient(event)
  const { error } = await database
    .from('student_contests')
    .upsert({ user_id: user.id, contest_id: contestId }, { onConflict: 'user_id,contest_id', ignoreDuplicates: true })

  if (error) throw createError({ statusCode: 400, statusMessage: 'Não foi possível acompanhar este concurso.' })
  return { followed: true }
})
