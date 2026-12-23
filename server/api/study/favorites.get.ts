import { createError } from 'h3'
import { createNeonDataClient, getAuthenticatedUser } from '../../utils/neon-data'
import { logDatabaseError } from '../../utils/database-diagnostics'

export default defineEventHandler(async (event) => {
  const user = await getAuthenticatedUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Entre para consultar suas favoritas.' })

  const database = createNeonDataClient(event)
  const { data, error } = await database
    .from('student_question_favorites')
    .select('question_id, created_at, study_questions(id, statement, source_label, source_year)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) {
    logDatabaseError('study.favorites.list', error)
    throw createError({ statusCode: 503, statusMessage: 'Não foi possível carregar suas questões favoritas.' })
  }
  return { favorites: data ?? [] }
})