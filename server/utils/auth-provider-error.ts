export type AuthProviderOperation = 'login' | 'register'

export interface AuthProviderFailure {
  statusCode: number
  statusMessage: string
}

const invalidCredentialsMessage = 'E-mail ou senha inválidos.'
const registrationFailureMessage =
  'Não foi possível criar a conta. Confira os dados e tente novamente.'
const unavailableMessage =
  'Serviço de autenticação temporariamente indisponível. Tente novamente mais tarde.'

const rateLimitCodes = new Set([
  'over_request_rate_limit',
  'over_email_send_rate_limit',
  'over_sms_send_rate_limit',
  'over_ip_rate_limit',
  'too_many_requests',
])

const registrationInputCodes = new Set([
  'email_address_invalid',
  'email_exists',
  'email_not_allowed',
  'password_too_short',
  'password_too_long',
  'weak_password',
  'validation_failed',
  'user_already_exists',
])

function readProviderField(error: unknown, field: 'code' | 'status' | 'name') {
  if (!error || typeof error !== 'object' || !(field in error)) return undefined
  return (error as Record<string, unknown>)[field]
}

/**
 * Converts Supabase Auth failures into safe HTTP responses.
 * Unknown failures fail closed as service errors instead of being mislabeled
 * as invalid credentials or exposing provider diagnostics.
 */
export function classifyAuthProviderFailure(
  error: unknown,
  operation: AuthProviderOperation,
): AuthProviderFailure {
  const code = readProviderField(error, 'code')
  const status = readProviderField(error, 'status')
  const name = readProviderField(error, 'name')

  if (
    status === 429 ||
    (typeof code === 'string' && rateLimitCodes.has(code))
  ) {
    return {
      statusCode: 429,
      statusMessage: 'Muitas tentativas. Aguarde um pouco e tente novamente.',
    }
  }

  if (operation === 'login' && code === 'invalid_credentials') {
    return { statusCode: 401, statusMessage: invalidCredentialsMessage }
  }

  if (operation === 'login' && code === 'email_not_confirmed') {
    return {
      statusCode: 403,
      statusMessage: 'Confirme seu e-mail antes de entrar.',
    }
  }

  if (
    operation === 'register' &&
    typeof code === 'string' &&
    registrationInputCodes.has(code)
  ) {
    return { statusCode: 400, statusMessage: registrationFailureMessage }
  }

  // Provider 5xx, retryable fetch failures, thrown network errors, and
  // unrecognized provider responses must not look like bad credentials.
  if (typeof status === 'number' && status >= 500) {
    return { statusCode: 503, statusMessage: unavailableMessage }
  }

  if (
    name === 'AuthRetryableFetchError' ||
    (typeof status === 'number' && status <= 0)
  ) {
    return { statusCode: 503, statusMessage: unavailableMessage }
  }

  return { statusCode: 503, statusMessage: unavailableMessage }
}
