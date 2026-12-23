-- Preserve the application's auth.users foreign keys with Neon Managed Better Auth.
-- Neon identities live in neon_auth."user"; this private projection preserves
-- the legacy Supabase-shaped columns consumed by the existing application schema.
create table if not exists public.auth_users (
  id uuid primary key references neon_auth."user"(id) on delete cascade,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);

revoke all on public.auth_users from public, anonymous, authenticated;

-- Keep the legacy auth.users relation expected by existing foreign keys and triggers.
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

-- PostgREST invokes this function with the authenticated user's JWT. It derives
-- the identity from auth.uid() instead of accepting a caller-supplied user ID.
create or replace function public.sync_current_auth_user()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Authentication is required to synchronize the user profile';
  end if;

  insert into public.auth_users (id, raw_user_meta_data)
  select
    u.id,
    pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
      'display_name', u.name,
      'email', u.email,
      'avatar_url', u.image,
      'role', u.role
    ))
  from neon_auth."user" u
  where u.id = current_user_id
  on conflict (id) do update
    set raw_user_meta_data = excluded.raw_user_meta_data;

  if not found then
    raise exception 'Authenticated identity was not found';
  end if;
end;
$$;

revoke all on function public.sync_current_auth_user() from public, anonymous;
grant execute on function public.sync_current_auth_user() to authenticated;

-- Backfill identities that existed before the application schema was applied.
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
