-- Allow trusted Supabase service-role JWTs through the profile privilege guard.
-- PostgREST executes requests through the authenticator connection role, so
-- current_user alone does not reliably identify service_role API requests.
create or replace function public.guard_profile_privileges()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if (case
    when coalesce(auth.jwt() ->> 'role', '') = 'service_role' then true
    when current_user in ('service_role', 'postgres') then true
    else (select private.is_admin())
  end) then
    new.updated_at := now();
    return new;
  end if;

  if new.role is distinct from old.role
     or new.account_status is distinct from old.account_status then
    raise exception 'Only an admin can change account role or status';
  end if;

  new.updated_at := now();
  return new;
end;
$function$;
