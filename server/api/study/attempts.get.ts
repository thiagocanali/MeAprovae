import { createError } from 'h3'
import { createNeonDataClient, getAuthenticatedUser } from '../../utils/neon-data'

export default defineEventHandler(async (event) => {
  const user = await getAuthenticatedUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Entre para consultar seu histórico.' })

  const database = createNeonDataClient(event)
  const { data, error } = await database
    .from('question_attempts')
    .select('id, question_id, selected_option_id, is_correct, submitted_at, study_questions(statement)')
    .eq('user_id', user.id)
    .order('submitted_at', { ascending: false })
    .limit(100)

  if (error) throw createError({ statusCode: 503, statusMessage: 'Não foi possível carregar seu histórico.' })
  return { attempts: data ?? [] }
})
