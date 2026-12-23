import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg'
import { createError } from 'h3'

const globalPool = globalThis as typeof globalThis & { __meaprovaeDatabasePool?: Pool }

function readConnectionString(): string {
  const config = useRuntimeConfig()
  const value = config.databaseUrl || process.env.DATABASE_URL
  if (typeof value !== 'string' || !value) {
    throw createError({ statusCode: 503, statusMessage: 'Banco de dados indisponível: configure DATABASE_URL no servidor.' })
  }

  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw createError({ statusCode: 500, statusMessage: 'DATABASE_URL inválida.' })
  }

  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) {
    throw createError({ statusCode: 500, statusMessage: 'DATABASE_URL deve apontar para PostgreSQL.' })
  }

  return value
}

export function buildDatabasePoolConfig(connectionString: string) {
  let url: URL
  try {
    url = new URL(connectionString)
  } catch {
    throw createError({ statusCode: 500, statusMessage: 'DATABASE_URL inválida.' })
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) {
    throw createError({ statusCode: 500, statusMessage: 'DATABASE_URL deve apontar para PostgreSQL.' })
  }

  const localHost = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  const requestedSslMode = url.searchParams.get('sslmode')
  if (!localHost && requestedSslMode === 'disable') {
    throw createError({ statusCode: 500, statusMessage: 'Conexões PostgreSQL remotas precisam usar TLS.' })
  }

  // Force certificate verification for remote databases. `sslmode` is removed
  // because node-postgres lets URL SSL parameters override the `ssl` object.
  url.searchParams.delete('sslmode')
  return {
    connectionString: url.toString(),
    ssl: localHost ? undefined : { rejectUnauthorized: true },
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  }
}

export function getDatabasePool(): Pool {
  if (globalPool.__meaprovaeDatabasePool) return globalPool.__meaprovaeDatabasePool

  const connectionString = readConnectionString()
  globalPool.__meaprovaeDatabasePool = new Pool(buildDatabasePoolConfig(connectionString))
  return globalPool.__meaprovaeDatabasePool
}

export async function queryDatabase<Row extends QueryResultRow = QueryResultRow>(
  text: string,
  values: readonly unknown[] = [],
): Promise<QueryResult<Row>> {
  return getDatabasePool().query<Row>(text, [...values])
}

export async function withDatabaseTransaction<T>(operation: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getDatabasePool().connect()
  try {
    await client.query('begin')
    const result = await operation(client)
    await client.query('commit')
    return result
  } catch (error) {
    await client.query('rollback').catch(() => undefined)
    throw error
  } finally {
    client.release()
  }
}

export async function withAuthenticatedDatabaseSession<T>(userId: string, operation: (client: PoolClient) => Promise<T>): Promise<T> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    throw createError({ statusCode: 401, statusMessage: 'Sessão inválida.' })
  }

  return withDatabaseTransaction(async (client) => {
    await client.query('set local role authenticated')
    await client.query("select set_config('request.jwt.claim.sub', $1, true)", [userId])
    await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: userId, role: 'authenticated' })])
    return operation(client)
  })
}
