import { describe, expect, it } from 'vitest'
import { classifyAuthProviderFailure } from '../../server/utils/auth-provider-error'

describe('classifyAuthProviderFailure', () => {
  it('treats only the explicit invalid_credentials code as a login 401', () => {
    expect(
      classifyAuthProviderFailure(
        { code: 'invalid_credentials', status: 400 },
        'login',
      ),
    ).toEqual({
      statusCode: 401,
      statusMessage: 'E-mail ou senha inválidos.',
    })
  })

  it('keeps unrecognized provider errors out of the invalid-credentials path', () => {
    expect(
      classifyAuthProviderFailure(
        { code: 'unexpected_provider_error', status: 400 },
        'login',
      ).statusCode,
    ).toBe(503)
  })

  it('maps provider outages and thrown network errors to a safe 503', () => {
    expect(
      classifyAuthProviderFailure({ status: 503 }, 'login').statusCode,
    ).toBe(503)
    expect(
      classifyAuthProviderFailure(new TypeError('fetch failed'), 'register')
        .statusCode,
    ).toBe(503)
  })

  it('maps provider rate limits by status or known error code to 429', () => {
    expect(
      classifyAuthProviderFailure(
        { code: 'over_request_rate_limit', status: 429 },
        'register',
      ).statusCode,
    ).toBe(429)
    expect(
      classifyAuthProviderFailure({ status: 429 }, 'login').statusCode,
    ).toBe(429)
  })

  it('keeps registration validation failures generic', () => {
    const failure = classifyAuthProviderFailure(
      { code: 'weak_password', status: 422 },
      'register',
    )
    expect(failure.statusCode).toBe(400)
    expect(failure.statusMessage).toBe(
      'Não foi possível criar a conta. Confira os dados e tente novamente.',
    )
  })

  it('does not expose provider diagnostics', () => {
    const failure = classifyAuthProviderFailure(
      { message: 'secret provider diagnostic', status: 500 },
      'login',
    )
    expect(failure.statusMessage).not.toContain('secret provider diagnostic')
  })
})
