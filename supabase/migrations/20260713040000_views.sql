-- =====================================================================
-- Views（plan.md §6.12 / C-5 / H-2）
-- security_invoker = off … 所有者(BYPASSRLS)権限で「公開列のみ」を返す。
-- 非公開列(full_name/phone/email)は含めないため物理的に漏れない。
-- =====================================================================

create or replace view public.public_profiles
  with (security_invoker = off)
as
  select id, nickname, bio, avatar_url, is_verified, created_at
  from public.profiles
  where is_deleted = false;

revoke all on public.public_profiles from anon, authenticated;
grant select on public.public_profiles to anon, authenticated;

-- 評価集計（H-2: 公開してよいのは平均・件数のみ）
create or replace view public.profile_stats
  with (security_invoker = off)
as
  select reviewee_id as profile_id,
         count(*)::int as review_count,
         round(avg(stars)::numeric, 2) as avg_stars
  from public.reviews
  group by reviewee_id;

revoke all on public.profile_stats from anon, authenticated;
grant select on public.profile_stats to anon, authenticated;

-- 完了実績（§4.9 派生表示: 支援タイプ投稿での完了タスク数）
create or replace view public.profile_support_stats
  with (security_invoker = off)
as
  select t.applicant_id as profile_id,
         count(*)::int as completed_count
  from public.tasks t
  where t.status = 'completed'
  group by t.applicant_id;

revoke all on public.profile_support_stats from anon, authenticated;
grant select on public.profile_support_stats to anon, authenticated;
