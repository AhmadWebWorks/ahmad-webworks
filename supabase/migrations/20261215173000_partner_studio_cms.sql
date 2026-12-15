-- Partner Studio CMS: services catalogue and portfolio case studies with Founder moderation.
create table if not exists public.partner_services (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partner_profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 120),
  category text not null default '',
  description text not null check (char_length(trim(description)) between 5 and 1200),
  price_label text not null default '',
  delivery_time text not null default '',
  content_status text not null default 'pending' check (content_status in ('pending','published','rejected')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists partner_services_partner_status_idx on public.partner_services(partner_id,content_status,sort_order);
create table if not exists public.partner_projects (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partner_profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 140),
  industry text not null default '',
  summary text not null check (char_length(trim(summary)) between 5 and 280),
  description text not null check (char_length(trim(description)) between 10 and 3000),
  project_url text,
  services_used text[] not null default '{}',
  results text not null default '',
  cover_image_url text,
  content_status text not null default 'pending' check (content_status in ('pending','published','rejected')),
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint partner_projects_url_check check (project_url is null or project_url ~ '^https?://')
);
create index if not exists partner_projects_partner_status_idx on public.partner_projects(partner_id,content_status,created_at desc);

create or replace function private.guard_partner_content_changes()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if (select private.is_admin()) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if not exists (
      select 1 from public.partner_profiles pp
      join public.profiles p on p.id=pp.owner_id
      where pp.id=new.partner_id and pp.owner_id=(select auth.uid())
        and p.role='partner' and p.account_status='active'
    ) then raise exception 'Active partners can only create content for their own profile.'; end if;
    new.content_status := 'pending';
    new.featured := false;
  else
    if new.partner_id is distinct from old.partner_id then raise exception 'Partner content ownership cannot be changed.'; end if;
    if not exists (
      select 1 from public.partner_profiles pp
      join public.profiles p on p.id=pp.owner_id
      where pp.id=old.partner_id and pp.owner_id=(select auth.uid())
        and p.role='partner' and p.account_status='active'
    ) then raise exception 'Only the owning active partner can edit this content.'; end if;
    new.content_status := 'pending';
    new.featured := old.featured;
  end if;
  return new;
end;
$$;
drop trigger if exists partner_services_guard_changes on public.partner_services;
create trigger partner_services_guard_changes before insert or update on public.partner_services
for each row execute function private.guard_partner_content_changes();
drop trigger if exists partner_projects_guard_changes on public.partner_projects;
create trigger partner_projects_guard_changes before insert or update on public.partner_projects
for each row execute function private.guard_partner_content_changes();

alter table public.partner_services enable row level security;
alter table public.partner_projects enable row level security;

drop policy if exists "Public reads published partner services" on public.partner_services;
create policy "Public reads published partner services" on public.partner_services for select to anon,authenticated
using (content_status='published' and exists(select 1 from public.partner_profiles pp where pp.id=partner_id and pp.review_status='approved' and pp.is_active=true));
drop policy if exists "Partners read own services" on public.partner_services;
create policy "Partners read own services" on public.partner_services for select to authenticated
using (exists(select 1 from public.partner_profiles pp where pp.id=partner_id and pp.owner_id=(select auth.uid())));
drop policy if exists "Admins read all partner services" on public.partner_services;
create policy "Admins read all partner services" on public.partner_services for select to authenticated using ((select private.is_admin()));
drop policy if exists "Partners create own services" on public.partner_services;
create policy "Partners create own services" on public.partner_services for insert to authenticated with check (
  exists(select 1 from public.partner_profiles pp join public.profiles p on p.id=pp.owner_id where pp.id=partner_id and pp.owner_id=(select auth.uid()) and p.role='partner' and p.account_status='active'));
drop policy if exists "Partners update own services" on public.partner_services;
create policy "Partners update own services" on public.partner_services for update to authenticated
using(exists(select 1 from public.partner_profiles pp where pp.id=partner_id and pp.owner_id=(select auth.uid())))
with check(exists(select 1 from public.partner_profiles pp where pp.id=partner_id and pp.owner_id=(select auth.uid())));
drop policy if exists "Partners delete own services" on public.partner_services;
create policy "Partners delete own services" on public.partner_services for delete to authenticated
using(exists(select 1 from public.partner_profiles pp where pp.id=partner_id and pp.owner_id=(select auth.uid())));
drop policy if exists "Admins manage partner services" on public.partner_services;
create policy "Admins manage partner services" on public.partner_services for all to authenticated using((select private.is_admin())) with check((select private.is_admin()));

drop policy if exists "Public reads published partner projects" on public.partner_projects;
create policy "Public reads published partner projects" on public.partner_projects for select to anon,authenticated
using(content_status='published' and exists(select 1 from public.partner_profiles pp where pp.id=partner_id and pp.review_status='approved' and pp.is_active=true));
drop policy if exists "Partners read own projects" on public.partner_projects;
create policy "Partners read own projects" on public.partner_projects for select to authenticated
using(exists(select 1 from public.partner_profiles pp where pp.id=partner_id and pp.owner_id=(select auth.uid())));
drop policy if exists "Admins read all partner projects" on public.partner_projects;
create policy "Admins read all partner projects" on public.partner_projects for select to authenticated using((select private.is_admin()));
drop policy if exists "Partners create own projects" on public.partner_projects;
create policy "Partners create own projects" on public.partner_projects for insert to authenticated with check(
  exists(select 1 from public.partner_profiles pp join public.profiles p on p.id=pp.owner_id where pp.id=partner_id and pp.owner_id=(select auth.uid()) and p.role='partner' and p.account_status='active'));
drop policy if exists "Partners update own projects" on public.partner_projects;
create policy "Partners update own projects" on public.partner_projects for update to authenticated
using(exists(select 1 from public.partner_profiles pp where pp.id=partner_id and pp.owner_id=(select auth.uid())))
with check(exists(select 1 from public.partner_profiles pp where pp.id=partner_id and pp.owner_id=(select auth.uid())));
drop policy if exists "Partners delete own projects" on public.partner_projects;
create policy "Partners delete own projects" on public.partner_projects for delete to authenticated
using(exists(select 1 from public.partner_profiles pp where pp.id=partner_id and pp.owner_id=(select auth.uid())));
drop policy if exists "Admins manage partner projects" on public.partner_projects;
create policy "Admins manage partner projects" on public.partner_projects for all to authenticated using((select private.is_admin())) with check((select private.is_admin()));

grant select on public.partner_services,public.partner_projects to anon,authenticated;
grant insert,update,delete on public.partner_services,public.partner_projects to authenticated;

comment on table public.partner_services is 'Partner-managed service catalogue; public visibility requires Founder publication and an approved active profile.';
comment on table public.partner_projects is 'Partner portfolio case studies; public visibility requires Founder publication and an approved active profile.';
