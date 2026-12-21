import { createError, readBody } from 'h3'
import { createSupabaseServerClient } from '../../utils/supabase'
import { classifyAuthProviderFailure } from '../../utils/auth-provider-error'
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

  const supabase = createSupabaseServerClient(event)
  let result

  try {
    result = await supabase.auth.signInWithPassword({ email, password })
  } catch (error) {
    throw createError(classifyAuthProviderFailure(error, 'login'))
  }

  if (result.error) {
    throw createError(classifyAuthProviderFailure(result.error, 'login'))
  }

  if (!result.data.user) {
    throw createError({ statusCode: 401, statusMessage: 'E-mail ou senha inválidos.' })
  }

  return { user: { id: result.data.user.id, email: result.data.user.email } }
})
