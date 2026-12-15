-- Public partner inquiries are submitted as anonymous visitors only.
-- Authenticated partners must not be able to manufacture their own referral leads.
drop policy if exists "Public submits partner inquiries" on public.partner_leads;
create policy "Public submits partner inquiries" on public.partner_leads
for insert to anon
with check (
  exists (
    select 1 from public.partner_profiles pp
    where pp.id = partner_id
      and pp.review_status = 'approved'
      and pp.is_active = true
  )
);
