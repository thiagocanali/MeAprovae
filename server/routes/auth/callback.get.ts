import { createError, getQuery, sendRedirect } from 'h3'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const token = typeof query.token === 'string' ? query.token : null
  if (token) return sendRedirect(event, `/redefinir-senha?token=${encodeURIComponent(token)}`, 303)
  if (query.error) throw createError({ statusCode: 400, statusMessage: 'Não foi possível confirmar sua autenticação. Solicite um novo link.' })
  const nextPath = query.next === '/redefinir-senha' ? '/redefinir-senha' : '/app'
  return sendRedirect(event, nextPath, 303)
})
