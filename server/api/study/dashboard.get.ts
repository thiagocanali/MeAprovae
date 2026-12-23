import { createError } from 'h3'
import { createNeonDataClient, getAuthenticatedUser } from '../../utils/neon-data'

export default defineEventHandler(async (event) => {
  const user = await getAuthenticatedUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Entre para consultar seu painel.' })

  const database = createNeonDataClient(event)
  const summary = await database.rpc('get_student_dashboard')

  if (summary.error || !summary.data) {
    throw createError({ statusCode: 503, statusMessage: 'Não foi possível calcular seu painel.' })
  }

  const performance = await database.rpc('get_student_subject_performance')

  if (performance.error || !Array.isArray(performance.data)) {
    throw createError({ statusCode: 503, statusMessage: 'Não foi possível calcular o desempenho por disciplina.' })
  }

  return {
    dashboard: summary.data,
    performanceBySubject: performance.data,
  }
})
