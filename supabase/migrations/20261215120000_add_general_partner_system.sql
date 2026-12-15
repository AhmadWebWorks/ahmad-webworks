-- General Partner System: lightweight profiles, public directory and referral leads.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role = any (array['admin','pa','employee','partner']::text[]));

create table if not exists public.partner_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  display_name text not null default '',
  brand_title text not null default '',
  slug text not null,
  avatar_url text,
  bio text not null default '',
  niche text not null default '',
  skills text[] not null default '{}',
  portfolio_links text[] not null default '{}',
  review_status text not null default 'pending' check (review_status in ('pending','approved','rejected')),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint partner_profiles_slug_check check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);
create unique index if not exists partner_profiles_slug_unique on public.partner_profiles (slug);
create index if not exists partner_profiles_public_idx on public.partner_profiles (review_status, is_active);

create table if not exists public.partner_leads (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partner_profiles(id) on delete restrict,
  client_name text not null check (char_length(trim(client_name)) between 2 and 120),
  contact_email text,
  contact_phone text,
  project_details text not null check (char_length(trim(project_details)) between 10 and 5000),
  status text not null default 'New' check (status in ('New','In Discussion','Active','Closed')),
  commission_status text not null default 'Not set' check (commission_status in ('Not set','Pending','Paid')),
  commission_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint partner_leads_contact_check check (nullif(trim(contact_email),'') is not null or nullif(trim(contact_phone),'') is not null)
);
create index if not exists partner_leads_partner_created_idx on public.partner_leads (partner_id, created_at desc);
create index if not exists partner_leads_status_idx on public.partner_leads (status);

create or replace function private.guard_partner_profile_changes()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if not (select private.is_admin()) then
    if tg_op = 'INSERT' then
      if new.owner_id <> (select auth.uid()) then raise exception 'Partner profiles can only be created for the signed-in partner.'; end if;
      new.review_status := 'pending';
      new.is_active := false;
    else
      if new.owner_id <> old.owner_id then raise exception 'Partner profile ownership cannot be changed.'; end if;
      new.review_status := 'pending';
      new.is_active := old.is_active;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists partner_profiles_guard_changes on public.partner_profiles;
create trigger partner_profiles_guard_changes before insert or update on public.partner_profiles
for each row execute function private.guard_partner_profile_changes();

create or replace function private.guard_partner_lead_changes()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.status := 'New'; new.commission_status := 'Not set'; new.commission_note := null; new.created_at := now();
  elsif not (select private.is_admin()) then
    new.partner_id := old.partner_id; new.client_name := old.client_name;
    new.contact_email := old.contact_email; new.contact_phone := old.contact_phone;
    new.project_details := old.project_details; new.commission_status := old.commission_status;
    new.commission_note := old.commission_note; new.created_at := old.created_at;
  end if;
  return new;
end;
$$;
drop trigger if exists partner_leads_guard_changes on public.partner_leads;
create trigger partner_leads_guard_changes before insert or update on public.partner_leads
for each row execute function private.guard_partner_lead_changes();

alter table public.partner_profiles enable row level security;
alter table public.partner_leads enable row level security;

drop policy if exists "Public reads approved active partners" on public.partner_profiles;
create policy "Public reads approved active partners" on public.partner_profiles for select to anon, authenticated
using (review_status = 'approved' and is_active = true);
drop policy if exists "Partners read own profile" on public.partner_profiles;
create policy "Partners read own profile" on public.partner_profiles for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists "Admins read all partner profiles" on public.partner_profiles;
create policy "Admins read all partner profiles" on public.partner_profiles for select to authenticated using ((select private.is_admin()));
drop policy if exists "Partners create own profile" on public.partner_profiles;
create policy "Partners create own profile" on public.partner_profiles for insert to authenticated with check (
  owner_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'partner' and p.account_status = 'active')
);
drop policy if exists "Partners update own profile" on public.partner_profiles;
create policy "Partners update own profile" on public.partner_profiles for update to authenticated
using (owner_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'partner' and p.account_status = 'active'))
with check (owner_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'partner' and p.account_status = 'active'));
drop policy if exists "Admins manage partner profiles" on public.partner_profiles;
create policy "Admins manage partner profiles" on public.partner_profiles for all to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));

drop policy if exists "Public submits partner inquiries" on public.partner_leads;
create policy "Public submits partner inquiries" on public.partner_leads for insert to anon, authenticated
with check (exists (select 1 from public.partner_profiles pp where pp.id = partner_id and pp.review_status = 'approved' and pp.is_active = true));
drop policy if exists "Partners and admins read partner leads" on public.partner_leads;
create policy "Partners and admins read partner leads" on public.partner_leads for select to authenticated
using ((select private.is_admin()) or exists (select 1 from public.partner_profiles pp where pp.id = partner_id and pp.owner_id = (select auth.uid())));
drop policy if exists "Partners update own lead status" on public.partner_leads;
create policy "Partners update own lead status" on public.partner_leads for update to authenticated
using (exists (select 1 from public.partner_profiles pp where pp.id = partner_id and pp.owner_id = (select auth.uid())))
with check (exists (select 1 from public.partner_profiles pp where pp.id = partner_id and pp.owner_id = (select auth.uid())));
drop policy if exists "Admins manage partner leads" on public.partner_leads;
create policy "Admins manage partner leads" on public.partner_leads for all to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));

grant select on public.partner_profiles to anon, authenticated;
grant insert, update on public.partner_profiles to authenticated;
grant select, insert, update on public.partner_leads to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('partner-assets','partner-assets',true,5242880,array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public=excluded.public, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Partners upload own public assets" on storage.objects;
create policy "Partners upload own public assets" on storage.objects for insert to authenticated with check (
  bucket_id='partner-assets' and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='partner' and p.account_status='active')
);
drop policy if exists "Partners delete own public assets" on storage.objects;
create policy "Partners delete own public assets" on storage.objects for delete to authenticated using (
  bucket_id='partner-assets' and (storage.foldername(name))[1]=(select auth.uid())::text
);
comment on table public.partner_profiles is 'Self-managed public partner profiles. Publicly visible only when approved and active.';
comment on table public.partner_leads is 'Project inquiries submitted through public partner profiles; visible to the referred partner and Founder.';
