import { createError, readBody } from 'h3'
import { callNeonAuth } from '../../utils/neon-auth'
import { getAuthRedirectOrigin } from '../../utils/auth-origin'
import { normalizeEmail } from '../../../shared/domain/auth/validation'

interface RecoverBody {
  email?: unknown
}

export default defineEventHandler(async (event) => {
  const body = (await readBody<RecoverBody>(event)) ?? {}
  const email = normalizeEmail(body.email)
  if (!email) throw createError({ statusCode: 400, statusMessage: 'Informe um e-mail válido.' })

  await callNeonAuth(event, 'request-password-reset', {
    email,
    redirectTo: new URL('/redefinir-senha', getAuthRedirectOrigin(event)).toString(),
  })
  return { success: true }
})
