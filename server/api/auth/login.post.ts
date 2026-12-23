import { createError, readBody } from 'h3'
import { callNeonAuth } from '../../utils/neon-auth'
import { createNeonDataClient } from '../../utils/neon-data'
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

  const result = await callNeonAuth<{ token?: string | null; user?: { id: string; email: string; name?: string; image?: string | null } }>(event, 'sign-in/email', { email, password })
  if (!result.user) {
    throw createError({ statusCode: 401, statusMessage: 'E-mail ou senha inválidos.' })
  }

  if (result.token) {
    const { error } = await createNeonDataClient(event, result.token).rpc('sync_current_auth_user', {
      p_display_name: result.user.name || result.user.email.split('@')[0],
      p_email: result.user.email,
      p_avatar_url: result.user.image ?? null,
    })
    if (error) {
      console.error('[auth] profile bootstrap failed after signin', { code: error.code, message: error.message })
      throw createError({
        statusCode: 503,
        statusMessage: 'Login realizado, mas não foi possível preparar seu perfil. Tente novamente.',
      })
    }
  }

  return { user: { id: result.user.id, email: result.user.email } }
})
