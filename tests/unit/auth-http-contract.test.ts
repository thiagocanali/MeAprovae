// Real H3 request parsing/status/redirects with an isolated Neon Auth/Data API adapter.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineEventHandler, setHeader, toWebHandler, type EventHandler } from 'h3'
import privateResponses from '../../server/middleware/private-responses'

const fixture = vi.hoisted(() => ({
  auth: vi.fn(),
  user: vi.fn(),
  database: { rpc: vi.fn() },
}))
vi.mock('../../server/utils/neon-auth', () => ({ callNeonAuth: fixture.auth }))
vi.mock('../../server/utils/neon-data', () => ({
  createNeonDataClient: () => fixture.database,
  getAuthenticatedUser: fixture.user,
}))

let handlers: Record<string, EventHandler>
beforeAll(async () => {
  vi.stubGlobal('defineEventHandler', defineEventHandler)
  handlers = {
    register: (await import('../../server/api/auth/register.post')).default,
    login: (await import('../../server/api/auth/login.post')).default,
    recover: (await import('../../server/api/auth/recover.post')).default,
    update: (await import('../../server/api/auth/update-password.post')).default,
    logout: (await import('../../server/api/auth/logout.post')).default,
    me: (await import('../../server/api/auth/me.get')).default,
    callback: (await import('../../server/routes/auth/callback.get')).default,
    editor: defineEventHandler(async (event) => {
      const { requirePlatformEditor } = await import('../../server/utils/admin')
      const { user } = await requirePlatformEditor(event)
      return { id: user.id }
    }),
  }
})
beforeEach(() => {
  vi.resetAllMocks()
  vi.stubGlobal('useRuntimeConfig', () => ({ authRedirectOrigin: 'https://meaprovae.vercel.app' }))
  fixture.user.mockResolvedValue(null)
  fixture.auth.mockImplementation((event) => {
    setHeader(event, 'Cache-Control', 'private, no-store')
    return Promise.resolve({ user: { id: 'synthetic-user', email: 'student@example.test' }, token: 'synthetic-session-token' })
  })
  fixture.database.rpc.mockResolvedValue({ data: true, error: null })
})
afterEach(() => vi.unstubAllGlobals())

async function request(name: string, body?: unknown, query = '', headers: Record<string, string> = {}) {
  const app = createApp({ debug: false, onError: () => {} }).use(privateResponses).use(handlers[name]!)
  return toWebHandler(app)(new Request(`https://app.test/${name === 'callback' ? 'auth/callback' : `api/auth/${name}`}${query}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }))
}

const valid = { email: '  STUDENT@example.test ', password: 'Synthetic-password', displayName: 'Estudante teste' }
const user = { id: 'synthetic-user', email: 'student@example.test', name: 'Estudante teste' }

describe('Neon Auth HTTP boundary', () => {
  it('registers with normalized identity and only returns public user fields', async () => {
    const response = await request('register', valid, '', { host: 'attacker.test', 'x-forwarded-host': 'attacker.test' })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ user: { id: user.id, email: user.email }, requiresEmailConfirmation: false })
    expect(fixture.auth).toHaveBeenCalledWith(expect.anything(), 'sign-up/email', {
      email: 'student@example.test', password: valid.password, name: valid.displayName,
      callbackURL: 'https://meaprovae.vercel.app/auth/callback',
    })
    expect(response.headers.get('cache-control')).toContain('no-store')
  })
  it('requests password reset on the canonical application origin', async () => {
    expect((await request('recover', { email: valid.email }, '', { host: 'evil.test' })).status).toBe(200)
    expect(fixture.auth).toHaveBeenCalledWith(expect.anything(), 'request-password-reset', {
      email: 'student@example.test', redirectTo: 'https://meaprovae.vercel.app/redefinir-senha',
    })
  })
  it.each(['register', 'recover'])('fails closed before %s when redirect origin is absent', async (name) => {
    vi.stubGlobal('useRuntimeConfig', () => ({ authRedirectOrigin: '' }))
    expect((await request(name, valid)).status).toBe(503)
    expect(fixture.auth).not.toHaveBeenCalled()
  })
  it.each([
    ['register', { ...valid, displayName: '' }],
    ['login', { email: 'bad', password: valid.password }],
    ['recover', { email: 'bad' }],
  ])('validates %s before contacting Neon Auth', async (name, body) => {
    expect((await request(name as string, body)).status).toBe(400)
    expect(fixture.auth).not.toHaveBeenCalled()
  })
  it('uses Better Auth email sign-in and hides provider diagnostics', async () => {
    expect(await (await request('login', valid)).json()).toEqual({ user: { id: user.id, email: user.email } })
    expect(fixture.auth).toHaveBeenCalledWith(expect.anything(), 'sign-in/email', {
      email: 'student@example.test', password: valid.password,
    })
  })
  it('requires a recovery token to set a new password', async () => {
    expect((await request('update', { password: valid.password })).status).toBe(400)
    expect((await request('update', { password: 'short', token: 'synthetic-token' })).status).toBe(400)
    expect((await request('update', { password: valid.password, token: 'synthetic-token' })).status).toBe(200)
    expect(fixture.auth).toHaveBeenCalledWith(expect.anything(), 'reset-password', {
      newPassword: valid.password, token: 'synthetic-token',
    })
  })
  it('logs out through Neon Auth and minimizes /me responses', async () => {
    expect((await request('logout', {})).status).toBe(200)
    expect(fixture.auth).toHaveBeenCalledWith(expect.anything(), 'sign-out', {})
    fixture.user.mockResolvedValueOnce(user).mockResolvedValueOnce(null)
    expect(await (await request('me')).json()).toEqual({ user: { id: user.id, email: user.email } })
    expect(await (await request('me')).json()).toEqual({ user: null })
  })
  it('keeps editorial permission in PostgreSQL instead of user metadata', async () => {
    expect((await request('editor')).status).toBe(401)
    fixture.user.mockResolvedValue(user)
    fixture.database.rpc.mockResolvedValueOnce({ data: false, error: null }).mockResolvedValueOnce({ data: true, error: null })
    expect((await request('editor')).status).toBe(403)
    expect((await request('editor')).status).toBe(200)
    expect(fixture.database.rpc).toHaveBeenCalledWith('has_platform_role', { p_required_role: 'editor' })
  })
  it('forwards a password-reset token only to the local reset page', async () => {
    const reset = await request('callback', undefined, '?token=synthetic-token')
    expect(reset.status).toBe(303)
    expect(reset.headers.get('location')).toBe('/redefinir-senha?token=synthetic-token')
    expect((await request('callback', undefined, '?error=expired')).status).toBe(400)
    expect((await request('callback')).headers.get('location')).toBe('/app')
  })
})
