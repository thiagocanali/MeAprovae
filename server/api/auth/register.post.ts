import { createError, readBody } from 'h3'
import { callNeonAuth } from '../../utils/neon-auth'
import { createNeonDataClient } from '../../utils/neon-data'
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

  const result = await callNeonAuth<{ token?: string | null; user?: { id: string; email: string; name?: string; image?: string | null; emailVerified?: boolean } }>(event, 'sign-up/email', {
    email,
    password,
    name: displayName,
    callbackURL: new URL('/auth/callback', getAuthRedirectOrigin(event)).toString(),
  })

  if (result.token && result.user) {
    const { error } = await createNeonDataClient(event, result.token).rpc('sync_current_auth_user', {
      p_display_name: result.user.name || displayName,
      p_email: result.user.email || email,
      p_avatar_url: result.user.image ?? null,
    })
    if (error) {
      console.error('[auth] profile bootstrap failed after signup', { code: error.code, message: error.message })
      throw createError({
        statusCode: 503,
        statusMessage: 'Conta criada, mas não foi possível preparar seu perfil. Entre novamente para concluir.',
      })
    }
  }

  return {
    user: result.user ? { id: result.user.id, email: result.user.email } : null,
    requiresEmailConfirmation: !result.token,
  }
})
