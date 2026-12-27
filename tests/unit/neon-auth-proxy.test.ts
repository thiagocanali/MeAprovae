import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineEventHandler, setHeader, toWebHandler } from 'h3'
import { callNeonAuth, getNeonJwt, getNeonSession } from '../../server/utils/neon-auth'

function eventHandler(run: (event: Parameters<typeof callNeonAuth>[0]) => Promise<unknown>) {
  return defineEventHandler(async (event) => {
    setHeader(event, 'Cache-Control', 'private, no-store')
    return run(event)
  })
}

async function request(handler: ReturnType<typeof eventHandler>, cookie = 'session=fixture', origin = 'https://meaprovae.vercel.app') {
  const app = createApp({ debug: false, onError: () => {} }).use(handler)
  return toWebHandler(app)(new Request('https://app.test/api', { headers: { cookie, origin } }))
}

beforeEach(() => {
  vi.stubGlobal('useRuntimeConfig', () => ({ neonAuthBaseUrl: 'https://auth.example.test/app/auth', authRedirectOrigin: 'https://meaprovae.vercel.app' }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Neon Managed Better Auth proxy', () => {
  it('forwards session cookie and trusted origin and returns upstream cookies without caching', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ user: { id: 'u-1', email: 'u@example.test' } }), {
      headers: { 'content-type': 'application/json', 'set-cookie': 'better-auth.session_token=opaque; Path=/; HttpOnly; Secure; SameSite=Lax', 'set-auth-jwt': 'jwt.fixture' },
    }))
    vi.stubGlobal('fetch', fetchMock)
    const response = await request(eventHandler((event) => callNeonAuth(event, 'get-session')))
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toContain('no-store')
    expect(response.headers.get('set-cookie')).toContain('better-auth.session_token=opaque')
    const [url, init] = fetchMock.mock.calls[0]!
    expect(String(url)).toBe('https://auth.example.test/app/auth/get-session')
    expect(new Headers(init.headers).get('cookie')).toBe('session=fixture')
    expect(new Headers(init.headers).get('origin')).toBe('https://meaprovae.vercel.app')
  })

  it('reads current session and obtains the Data API JWT from Managed Auth /token', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ user: { id: 'u-1', email: 'u@example.test' } }), { headers: { 'content-type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'eyJhbGciOiJub25lIn0.eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDEiLCJyb2xlIjoiYXV0aGVudGljYXRlZCJ9.signature' }), { headers: { 'content-type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)
    const app = createApp({ debug: false, onError: () => {} })
      .use(defineEventHandler(async (event) => ({ session: await getNeonSession(event), token: await getNeonJwt(event) })))
    const response = await toWebHandler(app)(new Request('https://app.test/api', { headers: { cookie: 'session=fixture' } }))
    expect(await response.json()).toEqual({ session: { user: { id: 'u-1', email: 'u@example.test' } }, token: 'eyJhbGciOiJub25lIn0.eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDEiLCJyb2xlIjoiYXV0aGVudGljYXRlZCJ9.signature' })
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      'https://auth.example.test/app/auth/get-session',
      'https://auth.example.test/app/auth/token',
    ])
  })

  it('retrieves a Data API JWT from the dedicated Managed Auth token endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ token: 'eyJhbGciOiJub25lIn0.eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDEiLCJyb2xlIjoiYXV0aGVudGljYXRlZCJ9.signature' }), {
      headers: { 'content-type': 'application/json' },
    }))
    vi.stubGlobal('fetch', fetchMock)
    const response = await request(eventHandler(async (event) => ({ token: await getNeonJwt(event) })))
    expect(await response.json()).toEqual({ token: 'eyJhbGciOiJub25lIn0.eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDEiLCJyb2xlIjoiYXV0aGVudGljYXRlZCJ9.signature' })
    expect(String(fetchMock.mock.calls[0]![0])).toBe('https://auth.example.test/app/auth/token')
  })

  it('falls back to the session JWT header when the Managed Auth token route is unavailable', async () => {
    const token = 'eyJhbGciOiJub25lIn0.eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTQwMDAtODAwMC04MDAwMDAwMDAwMDEiLCJyb2xlIjoiYXV0aGVudGljYXRlZCJ9.signature'
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Not found' }), {
        status: 404, headers: { 'content-type': 'application/json' },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ user: { id: 'u-1', email: 'u@example.test' } }), {
        headers: { 'content-type': 'application/json', 'set-auth-jwt': token },
      }))
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const response = await request(eventHandler(async (event) => ({ token: await getNeonJwt(event) })))
    expect(await response.json()).toEqual({ token })
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      'https://auth.example.test/app/auth/token',
      'https://auth.example.test/app/auth/get-session',
    ])
  })

  it('does not hide Managed Auth server errors behind the compatibility fallback', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: 'Temporarily unavailable' }), {
      status: 503, headers: { 'content-type': 'application/json' },
    }))
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const response = await request(eventHandler(async (event) => ({ token: await getNeonJwt(event) })))
    expect(response.status).toBe(503)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('rejects a JWT without a UUID subject rather than sending an unauthenticated Data API request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ token: 'eyJhbGciOiJub25lIn0.eyJzdWIiOiJub3QtYS11dWlkIn0.signature' }), {
      headers: { 'content-type': 'application/json' },
    }))
    vi.stubGlobal('fetch', fetchMock)
    const response = await request(eventHandler(async (event) => ({ token: await getNeonJwt(event) })))
    expect(await response.json()).toEqual({ token: null })
  })

  it('treats unauthenticated session and token requests as signed out', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: 'Unauthenticated' }), {
      status: 401, headers: { 'content-type': 'application/json' },
    })))
    const app = createApp({ debug: false, onError: () => {} })
      .use(defineEventHandler(async (event) => ({ session: await getNeonSession(event), token: await getNeonJwt(event) })))
    const response = await toWebHandler(app)(new Request('https://app.test/api'))
    expect(await response.json()).toEqual({ session: null, token: null })
  })

  it('fails closed when the Auth URL is absent or remote HTTP is configured', async () => {
    vi.stubGlobal('useRuntimeConfig', () => ({ neonAuthBaseUrl: '' }))
    expect((await request(eventHandler((event) => callNeonAuth(event, 'get-session')))).status).toBe(503)
    vi.stubGlobal('useRuntimeConfig', () => ({ neonAuthBaseUrl: 'http://auth.example.test/auth', authRedirectOrigin: 'https://meaprovae.vercel.app' }))
    process.env.NEON_AUTH_BASE_URL = ''
    expect((await request(eventHandler((event) => callNeonAuth(event, 'get-session')))).status).toBe(500)
  })

  it('maps upstream failures to safe application messages', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ code: 'INVALID_EMAIL_OR_PASSWORD', message: 'private upstream details' }), {
      status: 401, headers: { 'content-type': 'application/json' },
    })))
    const response = await request(eventHandler((event) => callNeonAuth(event, 'sign-in/email', { email: 'x', password: 'x' })))
    expect(response.status).toBe(401)
    expect(await response.text()).not.toContain('private upstream details')
  })
})
