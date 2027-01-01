-- Profile column privileges and storage write policies.
-- Already applied to production as version 20261230122237, so `supabase db push`
-- skips it there. Safe to run again on any environment.
-- Recovery: see docs/runbooks/security-hardening-recovery.md

revoke update on public.profiles from anon, authenticated;
grant update (name, bio, avatar_url, cover_url, social_links, website, location, slug,
  username, username_changed_at, previous_username, updated_at)
  on public.profiles to authenticated;

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile" on public.profiles
  for insert with check ((select auth.uid()) = id and role = 'Member'
    and status = 'active' and coalesce(verified, false) = false);

drop policy if exists "Authenticated Upload Access yuvakshar-media" on storage.objects;
drop policy if exists "Authenticated Update Access yuvakshar-media" on storage.objects;
drop policy if exists "Authenticated Delete Access yuvakshar-media" on storage.objects;

drop policy if exists "yuvakshar-media staff update" on storage.objects;
create policy "yuvakshar-media staff update" on storage.objects
  for update to authenticated
  using (bucket_id = 'yuvakshar-media' and public.auth_has_any_role(array['founder','admin','editor']))
  with check (bucket_id = 'yuvakshar-media');

drop policy if exists "yuvakshar-media staff delete" on storage.objects;
create policy "yuvakshar-media staff delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'yuvakshar-media' and public.auth_has_any_role(array['founder','admin','editor']));

drop policy if exists "Authenticated users can update articles" on storage.objects;
drop policy if exists "Authenticated users can delete articles" on storage.objects;

drop policy if exists "articles owner or staff update" on storage.objects;
create policy "articles owner or staff update" on storage.objects
  for update to authenticated
  using (bucket_id = 'articles' and (owner = (select auth.uid())
    or public.auth_has_any_role(array['founder','admin','editor'])))
  with check (bucket_id = 'articles');

drop policy if exists "articles owner or staff delete" on storage.objects;
create policy "articles owner or staff delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'articles' and (owner = (select auth.uid())
    or public.auth_has_any_role(array['founder','admin','editor'])));
