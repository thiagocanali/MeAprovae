-- Keep the legacy identity relation in the application schema.
-- Neon Managed Better Auth owns credentials and sessions; this private projection
-- stores only the profile fields required by existing FKs and RLS policies.
create table if not exists public.auth_users (
  id uuid primary key,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);

revoke all on public.auth_users from public, anonymous, authenticated;

-- The caller's signed JWT determines the identity. No caller-supplied user ID or
-- privileged role is accepted; users can only synchronize their own profile.
create or replace function public.sync_current_auth_user(
  p_display_name text,
  p_email text,
  p_avatar_url text default null
)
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

  if p_email is null or pg_catalog.btrim(p_email) = '' then
    raise exception 'A valid account email is required';
  end if;

  insert into public.auth_users (id, raw_user_meta_data)
  values (
    current_user_id,
    pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
      'display_name', coalesce(nullif(pg_catalog.btrim(p_display_name), ''), 'Estudante'),
      'email', pg_catalog.lower(pg_catalog.btrim(p_email)),
      'avatar_url', p_avatar_url
    ))
  )
  on conflict (id) do update
    set raw_user_meta_data = excluded.raw_user_meta_data;
end;
$$;

revoke all on function public.sync_current_auth_user(text, text, text) from public, anonymous;
grant execute on function public.sync_current_auth_user(text, text, text) to authenticated;
