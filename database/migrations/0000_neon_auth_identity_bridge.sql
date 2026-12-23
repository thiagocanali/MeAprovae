-- Preserve the application's auth.users foreign keys with Neon Managed Better Auth.
-- public.auth_users is maintained by Neon and mirrors neon_auth."user" identities.
-- This compatibility table is server-only and is deliberately not exposed by the Data API.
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

do $$
begin
  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.auth_users'::regclass
      and tgname = 'neon_auth_user_compatibility_sync'
      and not tgisinternal
  ) then
    create trigger neon_auth_user_compatibility_sync
      after insert or update of raw_user_meta_data on public.auth_users
      for each row execute function public.sync_neon_auth_user_compatibility();
  end if;
end;
$$;

insert into auth.users (id, raw_user_meta_data)
select id, coalesce(raw_user_meta_data, '{}'::jsonb)
from public.auth_users
on conflict (id) do update
  set raw_user_meta_data = excluded.raw_user_meta_data;
