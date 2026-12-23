-- Preserve the application's auth.users foreign keys with Neon Managed Better Auth.
-- Neon identities live in neon_auth."user"; this private projection preserves
-- the legacy Supabase-shaped columns consumed by the existing application schema.
create table if not exists public.auth_users (
  id uuid primary key references neon_auth."user"(id) on delete cascade,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);

revoke all on public.auth_users from public, anonymous, authenticated;

create or replace function public.sync_neon_auth_user_projection()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.auth_users (id, raw_user_meta_data)
  values (
    new.id,
    pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
      'display_name', new.name,
      'email', new.email,
      'avatar_url', new.image,
      'role', new.role
    ))
  )
  on conflict (id) do update
    set raw_user_meta_data = excluded.raw_user_meta_data;
  return new;
end;
$$;

revoke all on function public.sync_neon_auth_user_projection() from public, anonymous, authenticated;

drop trigger if exists neon_auth_user_projection_sync on neon_auth."user";
create trigger neon_auth_user_projection_sync
  after insert or update on neon_auth."user"
  for each row execute function public.sync_neon_auth_user_projection();

insert into public.auth_users (id, raw_user_meta_data)
select
  id,
  pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
    'display_name', name,
    'email', email,
    'avatar_url', image,
    'role', role
  ))
from neon_auth."user"
on conflict (id) do update
  set raw_user_meta_data = excluded.raw_user_meta_data;

-- The compatibility table is server-only and is deliberately not exposed by the Data API.
create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key references public.auth_users(id) on delete cascade,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);

revoke all on auth.users from public, anonymous, authenticated;

create or replace function public.sync_neon_auth_user_compatibility()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into auth.users (id, raw_user_meta_data)
  values (new.id, coalesce(new.raw_user_meta_data, '{}'::jsonb))
  on conflict (id) do update
    set raw_user_meta_data = excluded.raw_user_meta_data;
  return new;
end;
$$;

revoke all on function public.sync_neon_auth_user_compatibility() from public, anonymous, authenticated;

drop trigger if exists neon_auth_user_compatibility_sync on public.auth_users;
create trigger neon_auth_user_compatibility_sync
  after insert or update of raw_user_meta_data on public.auth_users
  for each row execute function public.sync_neon_auth_user_compatibility();

insert into auth.users (id, raw_user_meta_data)
select id, coalesce(raw_user_meta_data, '{}'::jsonb)
from public.auth_users
on conflict (id) do update
  set raw_user_meta_data = excluded.raw_user_meta_data;
