-- Allow the public project inquiry form to work for visitors who already have a Supabase session.
-- RLS still restricts submissions to an approved, active partner profile, and the
-- BEFORE INSERT trigger overwrites status/commission/created_at fields.
drop policy if exists "Public submits partner inquiries" on public.partner_leads;
create policy "Public submits partner inquiries"
on public.partner_leads
for insert
to anon, authenticated
with check (
  exists (
    select 1
    from public.partner_profiles pp
    where pp.id = partner_id
      and pp.review_status = 'approved'
      and pp.is_active = true
  )
);
