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

function mergeCookieHeader(current: string, responseCookies: string[]): string {
  const cookies = new Map<string, string>()
  for (const part of current.split(';')) {
    const separator = part.indexOf('=')
    if (separator <= 0) continue
    const name = part.slice(0, separator).trim()
    if (name) cookies.set(name, part.slice(separator + 1).trim())
  }
  for (const cookie of responseCookies) {
    const pair = cookie.split(';', 1)[0] || ''
    const separator = pair.indexOf('=')
    if (separator <= 0) continue
    const name = pair.slice(0, separator).trim()
    const value = pair.slice(separator + 1).trim()
    if (!name) continue
    if (!value || /max-age=0/i.test(cookie)) cookies.delete(name)
    else cookies.set(name, value)
  }
  return [...cookies].map(([name, value]) => name + '=' + value).join('; ')
}

export async function callNeonAuth<T>(event: H3Event, path: string, body?: Record<string, unknown>): Promise<T> {
  setHeader(event, 'Cache-Control', 'private, no-store')
  const headers = new Headers({ Accept: 'application/json' })
  const incomingCookie = getHeader(event, 'cookie') || ''
  const cookie = event.context.neonAuthCookie || incomingCookie
  if (cookie) headers.set('Cookie', cookie)
  // The Auth API receives requests at its own hostname; only Origin should
  // identify the trusted application domain. Do not override Host forwarding.
  headers.set('Origin', getAuthRedirectOrigin(event))
  if (body) headers.set('Content-Type', 'application/json')

  const baseUrl = getAuthBaseUrl(event)
  let response: Response
  try {
    response = await fetch(baseUrl + '/' + path.replace(/^\//, ''), {
      method: body ? 'POST' : 'GET',
      headers,
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'manual',
    })
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'Serviço de autenticação temporariamente indisponível. Tente novamente mais tarde.' })
  }

  const responseCookies = response.headers.getSetCookie?.() ?? []
  if (responseCookies.length) {
    // Keep cookies from the sign-in response and any subsequent session refresh
    // in the final browser response; a later Set-Cookie must not erase earlier ones.
    const outgoing = new Map<string, string>(
      (event.context.neonAuthResponseCookies as string[] | undefined || []).map((value) => {
        const pair = value.split(';', 1)[0] || ''
        const separator = pair.indexOf('=')
        return [separator > 0 ? pair.slice(0, separator).trim() : value, value]
      }),
    )
    for (const value of responseCookies) {
      const pair = value.split(';', 1)[0] || ''
      const separator = pair.indexOf('=')
      const name = separator > 0 ? pair.slice(0, separator).trim() : ''
      if (name) outgoing.set(name, value)
    }
    const combined = [...outgoing.values()]
    event.context.neonAuthResponseCookies = combined
    setHeader(event, 'set-cookie', combined)
    event.context.neonAuthCookie = mergeCookieHeader(cookie, responseCookies)
  }
  const authJwt = response.headers.get('set-auth-jwt')
  if (authJwt) event.context.neonAuthJwt = authJwt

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

function getJwtSubject(token: string): string | null {
  try {
    const payload = token.split('.')[1]
    if (!payload) return null
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
    const claims = JSON.parse(atob(normalized)) as { sub?: unknown }
    return typeof claims.sub === 'string' ? claims.sub : null
  } catch {
    return null
  }
}

export async function getNeonJwt(event: H3Event): Promise<string | null> {
  try {
    // Neon Managed Auth exposes a dedicated JWT endpoint. Do not reuse the
    // opaque session token or assume a sign-in response contains a Data API JWT.
    event.context.neonAuthJwt = undefined
    let tokenResponse: { token?: unknown } | null = null
    try {
      tokenResponse = await callNeonAuth<{ token?: unknown }>(event, 'token')
    } catch (error) {
      const statusCode = error && typeof error === 'object' && 'statusCode' in error
        ? (error as { statusCode?: unknown }).statusCode
        : undefined
      // Older Managed Auth deployments may not expose /token. Only treat
      // route/method absence as a compatibility signal; preserve real outages.
      if (statusCode !== 404 && statusCode !== 405) throw error
    }
    let token = typeof tokenResponse?.token === 'string' ? tokenResponse.token : null

    // Compatibility fallback for Managed Auth deployments that return the JWT
    // through Set-Auth-Jwt on get-session instead of the /token response body.
    if (!token) {
      event.context.neonAuthJwt = undefined
      await callNeonAuth<NeonAuthSession | null>(event, 'get-session')
      token = typeof event.context.neonAuthJwt === 'string' ? event.context.neonAuthJwt : null
    }

    const subject = token ? getJwtSubject(token) : null
    const validUuidSubject = Boolean(subject && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(subject))
    if (!token || !validUuidSubject) {
      const cookieNames = (value: string) => value
        .split(';')
        .map((part) => part.split('=', 1)[0]?.trim())
        .filter((name): name is string => Boolean(name))
      console.error('[neon-auth] Data API JWT unavailable or missing UUID subject', {
        tokenPresent: Boolean(token),
        subjectPresent: Boolean(subject),
        subjectIsUuid: validUuidSubject,
        requestCookieNames: cookieNames(getHeader(event, 'cookie') || ''),
        forwardedCookieNames: cookieNames(event.context.neonAuthCookie || ''),
        responseCookieNames: ((event.context.neonAuthResponseCookies as string[] | undefined) || [])
          .map((value) => value.split(';', 1)[0]?.split('=', 1)[0]?.trim())
          .filter(Boolean),
      })
      return null
    }
    return token
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error && (error as { statusCode: number }).statusCode === 401) return null
    throw error
  }
}
