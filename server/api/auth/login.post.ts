import { createError, readBody } from 'h3'
import { callNeonAuth } from '../../utils/neon-auth'
import { isValidPassword, normalizeEmail } from '../../../shared/domain/auth/validation'

interface LoginBody {
  email?: unknown
  password?: unknown
}

export default defineEventHandler(async (event) => {
  const body = (await readBody<LoginBody>(event)) ?? {}
  const email = normalizeEmail(body.email)
  const password = body.password

  if (!email || !isValidPassword(password)) {
    throw createError({ statusCode: 400, statusMessage: 'Informe e-mail e senha válidos.' })
  }

  const result = await callNeonAuth<{ user?: { id: string; email: string } }>(event, 'sign-in/email', { email, password })
  if (!result.user) {
    throw createError({ statusCode: 401, statusMessage: 'E-mail ou senha inválidos.' })
  }

  return { user: { id: result.user.id, email: result.user.email } }
})
