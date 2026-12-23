import { describe, expect, it } from 'vitest'
import { buildDatabasePoolConfig } from '../../server/utils/database'

describe('Neon PostgreSQL connection configuration', () => {
  it('forces verified TLS for a remote database', () => {
    const config = buildDatabasePoolConfig('postgresql://user:password@ep-example.us-east-2.aws.neon.tech/app?sslmode=require')

    expect(config.ssl).toEqual({ rejectUnauthorized: true })
    expect(config.connectionString).not.toContain('sslmode=')
    expect(config.max).toBe(5)
  })

  it('allows plaintext only for a local disposable PostgreSQL instance', () => {
    const config = buildDatabasePoolConfig('postgres://postgres:postgres@127.0.0.1:5432/postgres')
    expect(config.ssl).toBeUndefined()
  })

  it('rejects remote connections that explicitly disable TLS', () => {
    expect(() => buildDatabasePoolConfig('postgres://user:password@db.example.test/app?sslmode=disable'))
      .toThrow('Conexões PostgreSQL remotas precisam usar TLS.')
  })

  it('rejects non-PostgreSQL connection URLs', () => {
    expect(() => buildDatabasePoolConfig('https://example.test/database'))
      .toThrow('DATABASE_URL deve apontar para PostgreSQL.')
  })
})
