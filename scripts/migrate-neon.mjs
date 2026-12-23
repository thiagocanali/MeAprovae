import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import pg from 'pg'

const { Pool } = pg
const apply = process.argv.includes('--apply')
const branchFlag = process.argv.indexOf('--branch')
const branch = branchFlag >= 0 ? process.argv[branchFlag + 1] : ''
const url = process.env.DATABASE_URL

if (!url) throw new Error('Configure DATABASE_URL no ambiente local do processo.')
if (branch && /(^|[-_])(main|prod(uction)?)([-_]|$)/i.test(branch)) {
  throw new Error('Migrations automáticas em branches production/main são bloqueadas.')
}
if (apply && url.includes('neon.tech') && !branch) {
  throw new Error('Para aplicar em Neon, informe explicitamente --branch <nome-nao-produtivo>.')
}

const migrationsPath = resolve('database/migrations')
const names = (await readdir(migrationsPath)).filter((name) => name.endsWith('.sql')).sort()
const pool = new Pool({ connectionString: url, ssl: url.includes('neon.tech') ? { rejectUnauthorized: true } : undefined })
const client = await pool.connect()
try {
  await client.query('select 1')
  if (apply) {
    await client.query('select pg_advisory_lock($1)', [741952013])
    await client.query(`create table if not exists public.app_schema_migrations (
      name text primary key,
      sha256 text not null,
      applied_at timestamptz not null default now()
    )`)
  }
  const rows = apply ? await client.query('select name, sha256 from public.app_schema_migrations') : { rows: [] }
  const applied = new Map(rows.rows.map((row) => [row.name, row.sha256]))
  for (const name of names) {
    const sql = await readFile(resolve(migrationsPath, name), 'utf8')
    const sha256 = createHash('sha256').update(sql).digest('hex')
    if (applied.has(name)) {
      if (applied.get(name) !== sha256) throw new Error(`Checksum divergente para ${name}; pare e investigue o histórico.`)
      continue
    }
    console.log(`${apply ? 'Aplicando' : 'Pendente'} ${name}`)
    if (!apply) continue
    await client.query('begin')
    try {
      await client.query(sql)
      await client.query('insert into public.app_schema_migrations(name, sha256) values ($1,$2)', [name, sha256])
      await client.query('commit')
    } catch (error) {
      await client.query('rollback')
      throw error
    }
  }
  if (!names.some((name) => !applied.has(name))) console.log('Schema já está atualizado.')
} finally {
  if (apply) await client.query('select pg_advisory_unlock($1)', [741952013]).catch(() => {})
  client.release()
  await pool.end()
}
