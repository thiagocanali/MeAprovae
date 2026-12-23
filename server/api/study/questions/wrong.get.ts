import { createError } from 'h3'
import { createNeonDataClient, getAuthenticatedUser } from '../../../utils/neon-data'

export default defineEventHandler(async (event) => {
  const user = await getAuthenticatedUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Entre para revisar suas questões.' })

  const database = createNeonDataClient(event)
  const { data, error } = await database.rpc('get_student_wrong_questions', { p_limit: 50 })

  if (error) throw createError({ statusCode: 503, statusMessage: 'Não foi possível carregar suas questões para revisão.' })
  return { questions: data ?? [] }
})
