-- =====================================================================
-- Realtime publication（plan.md §8.2）
-- RLS が Realtime にも適用される前提で、購読対象テーブルを publication に追加。
-- messages は task 当事者のみ受信可（RLS）。community はタイムライン購読。
-- =====================================================================

-- 変更差分に full row を載せる（RLS 判定・削除検知のため）
alter table public.messages          replica identity full;
alter table public.community_posts    replica identity full;
alter table public.community_comments replica identity full;
alter table public.community_likes    replica identity full;
alter table public.tasks              replica identity full;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages;
    alter publication supabase_realtime add table public.community_posts;
    alter publication supabase_realtime add table public.community_comments;
    alter publication supabase_realtime add table public.community_likes;
    alter publication supabase_realtime add table public.tasks;
  end if;
exception when duplicate_object then
  null;
end $$;
