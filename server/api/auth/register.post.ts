import { createError, readBody } from 'h3'
import { createSupabaseServerClient } from '../../utils/supabase'
import { classifyAuthProviderFailure } from '../../utils/auth-provider-error'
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

  const supabase = createSupabaseServerClient(event)
  let result

  try {
    result = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName },
        emailRedirectTo: new URL('/auth/callback', getAuthRedirectOrigin(event)).toString(),
      },
    })
  } catch (error) {
    throw createError(classifyAuthProviderFailure(error, 'register'))
  }

  if (result.error) {
    throw createError(classifyAuthProviderFailure(result.error, 'register'))
  }

  return {
    user: result.data.user ? { id: result.data.user.id, email: result.data.user.email } : null,
    requiresEmailConfirmation: !result.data.session,
  }
})
