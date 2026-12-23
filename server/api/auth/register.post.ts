import { createError, readBody } from 'h3'
import { callNeonAuth } from '../../utils/neon-auth'
import { getAuthRedirectOrigin } from '../../utils/auth-origin'
import { isValidPassword, normalizeDisplayName, normalizeEmail } from '../../../shared/domain/auth/validation'

interface RegisterBody {
  email?: unknown
  password?: unknown
  displayName?: unknown
}

export default defineEventHandler(async (event) => {
  const body = (await readBody<RegisterBody>(event)) ?? {}
  const email = normalizeEmail(body.email)
  const password = body.password
  const displayName = normalizeDisplayName(body.displayName)

  if (!email) throw createError({ statusCode: 400, statusMessage: 'Informe um e-mail válido.' })
  if (!isValidPassword(password)) throw createError({ statusCode: 400, statusMessage: 'A senha deve ter entre 8 e 72 caracteres.' })
  if (!displayName) throw createError({ statusCode: 400, statusMessage: 'Informe um nome entre 2 e 60 caracteres.' })

  const result = await callNeonAuth<{ token?: string | null; user?: { id: string; email: string; emailVerified?: boolean } }>(event, 'sign-up/email', {
    email,
    password,
    name: displayName,
    callbackURL: new URL('/auth/callback', getAuthRedirectOrigin(event)).toString(),
  })

  return {
    user: result.user ? { id: result.user.id, email: result.user.email } : null,
    requiresEmailConfirmation: !result.token,
  }
})
