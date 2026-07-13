-- =====================================================================
-- Storage buckets & policies（plan.md §7.7 + L-4）
-- object name 規約はバケット名を含めない: '{scope_id}/{file}'
-- =====================================================================

insert into storage.buckets (id, name, public)
values
  ('post-images',      'post-images',      false),
  ('message-images',   'message-images',   false),
  ('community-images', 'community-images', true),
  ('avatars',          'avatars',          true)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- message-images（当事者のみ。object name 先頭フォルダ = task_id）
-- ---------------------------------------------------------------------
create policy "msg image read" on storage.objects
  for select using (
    bucket_id = 'message-images'
    and exists(
      select 1 from public.tasks t
      where t.id::text = (storage.foldername(name))[1]
        and (t.poster_id = (select auth.uid()) or t.applicant_id = (select auth.uid()))
    )
  );
create policy "msg image write" on storage.objects
  for insert with check (
    bucket_id = 'message-images'
    and exists(
      select 1 from public.tasks t
      where t.id::text = (storage.foldername(name))[1]
        and t.status = 'open'
        and (t.poster_id = (select auth.uid()) or t.applicant_id = (select auth.uid()))
    )
  );

-- ---------------------------------------------------------------------
-- post-images（非公開。読み取りは投稿所有者 or 公開署名URL経由（サーバー発行）。
--   ここでは所有者に read/write を許可。一覧配布は署名URL(M-3)。object先頭 = post_id）
-- ---------------------------------------------------------------------
create policy "post image owner rw" on storage.objects
  for all using (
    bucket_id = 'post-images'
    and exists(
      select 1 from public.posts p
      where p.id::text = (storage.foldername(name))[1]
        and p.author_id = (select auth.uid())
    )
  )
  with check (
    bucket_id = 'post-images'
    and exists(
      select 1 from public.posts p
      where p.id::text = (storage.foldername(name))[1]
        and p.author_id = (select auth.uid())
    )
  );

-- ---------------------------------------------------------------------
-- community-images / avatars（公開読み取り。書き込みは本人フォルダのみ。
--   object name 先頭フォルダ = user_id）
-- ---------------------------------------------------------------------
create policy "public bucket read" on storage.objects
  for select using (bucket_id in ('community-images', 'avatars'));
create policy "own folder write" on storage.objects
  for insert with check (
    bucket_id in ('community-images', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "own folder update" on storage.objects
  for update using (
    bucket_id in ('community-images', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "own folder delete" on storage.objects
  for delete using (
    bucket_id in ('community-images', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
