create role anonymous nologin;
create role authenticated nologin;
create schema auth;
create table public.auth_users(id uuid primary key, raw_user_meta_data jsonb not null default '{}'::jsonb);
create function auth.uid() returns uuid language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'sub')::uuid $$;
grant usage on schema auth to anonymous, authenticated;
grant execute on function auth.uid() to anonymous, authenticated;
