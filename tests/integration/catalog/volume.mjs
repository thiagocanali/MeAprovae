// Synthetic volume measurement; always creates a new local disposable PostgreSQL.
// No real content, human review, hosted benchmark or production connection.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
const name = 'catalog-volume-' + randomUUID().slice(0, 8),
  password = randomUUID(),
  artifact = mkdtempSync(join(tmpdir(), 'meaprovae-catalog-volume-'))
const dockerEnv = { ...process.env }
for (const key of [
  'DOCKER_HOST',
  'DOCKER_CONTEXT',
  'DOCKER_TLS',
  'DOCKER_TLS_VERIFY',
  'DOCKER_CERT_PATH',
])
  delete dockerEnv[key]
const run = (a, input) =>
  execFileSync('docker', ['--host=unix:///var/run/docker.sock', ...a], {
    env: dockerEnv,
    encoding: 'utf8',
    input,
    stdio: ['pipe', 'pipe', 'pipe'],
    maxBuffer: 16 * 1024 * 1024,
  })
let started = false
try {
  run([
    'run',
    '-d',
    '--name',
    name,
    '--tmpfs',
    '/var/lib/postgresql/data:rw,size=256m',
    '-e',
    'POSTGRES_PASSWORD=' + password,
    'postgres:17',
  ])
  started = true
  let ready = false
  for (let i = 0; i < 60; i++) {
    try {
      run(['exec', name, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres'])
      ready = true
      break
    } catch {
      await new Promise((r) => setTimeout(r, 250))
    }
  }
  if (!ready) throw Error('Local DB not ready')
  const sql = (t) =>
    run(
      [
        'exec',
        '-i',
        name,
        'psql',
        '-X',
        '-U',
        'postgres',
        '-v',
        'ON_ERROR_STOP=1',
      ],
      t,
    )
  sql(readFileSync('tests/integration/bootstrap.sql'))
  for (const f of readdirSync('database/migrations')
    .filter((p) => p.endsWith('.sql'))
    .sort())
    sql(readFileSync('database/migrations/' + f))
  sql(`insert into public.auth_users(id) values(md5('volume-editor')::uuid);insert into public.platform_admins(user_id,role) values(md5('volume-editor')::uuid,'editor');
insert into public.study_contests(id,slug,title) values(md5('volume-contest')::uuid,'volume-synthetic','Volume synthetic only');
insert into public.study_notices(id,contest_id,title) values(md5('volume-notice')::uuid,md5('volume-contest')::uuid,'Volume notice');
insert into public.study_subjects(id,name) select md5('volume-subject-'||n)::uuid,'Volume subject '||n from generate_series(1,4) n;
insert into public.study_topics(id,subject_id,name) select md5('volume-topic-'||n)::uuid,md5('volume-subject-'||(((n-1)%4)+1))::uuid,'Volume topic '||n from generate_series(1,20) n;
insert into public.study_questions(id,notice_id,subject_id,topic_id,statement) select md5('volume-question-'||n)::uuid,md5('volume-notice')::uuid,md5('volume-subject-'||(((n-1)%4)+1))::uuid,md5('volume-topic-'||(((n-1)%20)+1))::uuid,'Synthetic volume question number '||n||', fixture only.' from generate_series(1,5000) n;
insert into public.question_content_releases(id,release_name,content_sha256,git_commit,notice_id,question_count,manifest) select md5('volume-release-'||r)::uuid,'volume-synthetic-'||r,repeat('a',64),repeat('b',40),md5('volume-notice')::uuid,100,jsonb_build_object('release','volume-synthetic-'||r,'contentSha256',repeat('a',64),'checks',(select jsonb_agg(jsonb_build_object('externalId','volume-q-'||n,'family','skill-'||(((n-1)%20)+1))) from generate_series((r-1)*100+1,r*100) n)) from generate_series(1,50) r;
insert into public.question_content_release_items(release_id,external_id,question_id,rights_evidence) select md5('volume-release-'||(((n-1)/100)+1))::uuid,'volume-q-'||n,md5('volume-question-'||n)::uuid,'Synthetic fixture, rights unverified.' from generate_series(1,5000) n;
insert into public.exam_catalog_models(id,title,description,kind) select md5('volume-model-'||n)::uuid,'Volume model '||n,'Synthetic volume fixture only.','multidisciplinary' from generate_series(1,2000) n;
insert into public.exam_catalog_versions(model_id,version,question_count,duration_minutes) select md5('volume-model-'||n)::uuid,1,20,120 from generate_series(1,2000) n;
insert into public.exam_catalog_items(model_id,version,position,question_id) select md5('volume-model-'||n)::uuid,1,p,md5('volume-question-'||((((n-1)*20+p-1)%5000)+1))::uuid from generate_series(1,2000) n cross join generate_series(1,20) p;
analyze;`)
  const invoke = `set role authenticated;select set_config('request.jwt.claim.sub',md5('volume-editor')::uuid::text,false);`
  const query = `select public.get_exam_catalog_quality(md5('volume-model-1')::uuid,1,1,10)`
  let out = run([
    'exec',
    name,
    'psql',
    '-XqAt',
    '-U',
    'postgres',
    '-v',
    'ON_ERROR_STOP=1',
    '-c',
    invoke + query,
  ])
  const result = JSON.parse(out.slice(out.indexOf('{')))
  if (result.totalMatches !== 7 || result.totalFamilyMatches !== 39)
    throw Error('Incorrect volume overlap counts')
  const times = []
  for (let i = 0; i < 3; i++) {
    out = run([
      'exec',
      name,
      'psql',
      '-XqAt',
      '-U',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      invoke + 'EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) ' + query,
    ])
    const plan = JSON.parse(out.slice(out.indexOf('[')))[0]
    times.push(plan['Execution Time'])
    writeFileSync(
      artifact + '/volume-plan-' + i + '.json',
      JSON.stringify(plan, null, 2),
    )
  }
  const summary = {
    models: 2000,
    questions: 5000,
    items: 40000,
    releases: 50,
    role: 'authenticated editor',
    totalIdMatches: result.totalMatches,
    totalFamilyMatches: result.totalFamilyMatches,
    warmExecutionMilliseconds: times,
    fixtureOnly: true,
    hostedBenchmark: false,
  }
  writeFileSync(
    artifact + '/volume-result.json',
    JSON.stringify(summary, null, 2),
  )
  console.log(JSON.stringify({ ...summary, artifact }))
} catch (e) {
  console.error(
    e.message.split('\n')[0].replaceAll(password, '[fixture-password]'),
  )
  process.exitCode = 1
} finally {
  if (started) run(['rm', '-f', '-v', name])
}
