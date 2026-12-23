import { createError, getHeader, setHeader, type H3Event } from 'h3'
import { getAuthRedirectOrigin } from './auth-origin'

export interface NeonAuthUser {
  id: string
  email: string
  name?: string
  emailVerified?: boolean
}

export interface NeonAuthSession {
  user: NeonAuthUser
  session?: { id: string; expiresAt?: string }
}

function getAuthBaseUrl(event: H3Event): string {
  const config = useRuntimeConfig(event)
  const value = config.neonAuthBaseUrl || process.env.NEON_AUTH_BASE_URL
  if (typeof value !== 'string' || !value) {
    throw createError({ statusCode: 503, statusMessage: 'Autenticação indisponível: configure NEON_AUTH_BASE_URL.' })
  }
  try {
    const url = new URL(value)
    const localHost = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]'
    if (url.protocol !== 'https:' && !localHost) throw new Error('TLS obrigatório')
    return url.toString().replace(/\/$/, '')
  } catch {
    throw createError({ statusCode: 500, statusMessage: 'NEON_AUTH_BASE_URL inválida.' })
  }
}

export async function callNeonAuth<T>(event: H3Event, path: string, body?: Record<string, unknown>): Promise<T> {
  setHeader(event, 'Cache-Control', 'private, no-store')
  const headers = new Headers({ Accept: 'application/json' })
  const cookie = getHeader(event, 'cookie')
  if (cookie) headers.set('Cookie', cookie)
  // Keep Origin and forwarded host aligned to the same server-configured
  // canonical origin. Vercel's internal Host can differ from the public alias.
  const canonicalOrigin = getAuthRedirectOrigin(event)
  const canonicalUrl = new URL(canonicalOrigin)
  headers.set('Origin', canonicalOrigin)
  headers.set('x-forwarded-host', canonicalUrl.host)
  headers.set('x-forwarded-proto', canonicalUrl.protocol.slice(0, -1))
  if (body) headers.set('Content-Type', 'application/json')

  const baseUrl = getAuthBaseUrl(event)
  let response: Response
  try {
    response = await fetch(`${baseUrl}/${path.replace(/^\//, '')}`, {
      method: body ? 'POST' : 'GET',
      headers,
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'manual',
    })
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'Serviço de autenticação temporariamente indisponível. Tente novamente mais tarde.' })
  }

  const responseCookies = response.headers.getSetCookie?.() ?? []
  if (responseCookies.length) setHeader(event, 'set-cookie', responseCookies)

  const contentType = response.headers.get('content-type') || ''
  let result: unknown = null
  if (contentType.includes('application/json')) {
    result = await response.json().catch(() => null)
  } else if (response.status >= 400) {
    result = await response.text().catch(() => '')
  }

  if (!response.ok) {
    const details = result && typeof result === 'object' ? result as Record<string, unknown> : {}
    const code = typeof details.code === 'string' ? details.code : ''
    const message = typeof details.message === 'string' ? details.message : ''
    const upstreamError = typeof details.error === 'string'
      ? details.error.slice(0, 180)
      : details.error && typeof details.error === 'object'
        ? Object.keys(details.error as Record<string, unknown>).slice(0, 8)
        : undefined
    console.warn('[neon-auth] upstream request failed', {
      path,
      status: response.status,
      contentType,
      code: code || undefined,
      message: message.slice(0, 180) || undefined,
      upstreamError,
      origin: headers.get('Origin'),
      forwardedHost: headers.get('x-forwarded-host'),
      forwardedProto: headers.get('x-forwarded-proto'),
      bodyKeys: Object.keys(details).slice(0, 8),
    })
    const status = response.status >= 500 ? 503 : response.status
    if (status === 401 || code === 'INVALID_EMAIL_OR_PASSWORD') {
      throw createError({ statusCode: 401, statusMessage: 'E-mail ou senha inválidos.' })
    }
    if (status === 409 || code.toLowerCase().includes('email')) {
      throw createError({ statusCode: 409, statusMessage: 'Já existe uma conta com esse e-mail.' })
    }
    throw createError({ statusCode: status, statusMessage: status === 503 ? 'Serviço de autenticação temporariamente indisponível. Tente novamente mais tarde.' : (message || 'Não foi possível concluir a autenticação.') })
  }

  return result as T
}

export async function getNeonSession(event: H3Event): Promise<NeonAuthSession | null> {
  try {
    const result = await callNeonAuth<NeonAuthSession | null>(event, 'get-session')
    if (!result || !result.user || typeof result.user.id !== 'string' || typeof result.user.email !== 'string') return null
    return result
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error && (error as { statusCode: number }).statusCode === 401) return null
    throw error
  }
}

export async function getNeonJwt(event: H3Event): Promise<string | null> {
  try {
    const result = await callNeonAuth<{ token?: unknown }>(event, 'token')
    return typeof result?.token === 'string' ? result.token : null
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error && (error as { statusCode: number }).statusCode === 401) return null
    throw error
  }
}
