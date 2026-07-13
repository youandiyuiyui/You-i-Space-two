-- =====================================================================
-- Row Level Security（plan.md §7 + feedback1 §13 反映）
-- 大原則: 全テーブル enable + force、明示ポリシーのみ許可。
-- =====================================================================

alter table public.profiles          enable row level security;
alter table public.profiles          force  row level security;
alter table public.categories        enable row level security;
alter table public.categories        force  row level security;
alter table public.posts             enable row level security;
alter table public.posts             force  row level security;
alter table public.post_categories   enable row level security;
alter table public.post_categories   force  row level security;
alter table public.post_images       enable row level security;
alter table public.post_images       force  row level security;
alter table public.post_favorites    enable row level security;
alter table public.post_favorites    force  row level security;
alter table public.post_comments     enable row level security;
alter table public.post_comments     force  row level security;
alter table public.post_shares       enable row level security;
alter table public.post_shares       force  row level security;
alter table public.tasks             enable row level security;
alter table public.tasks             force  row level security;
alter table public.messages          enable row level security;
alter table public.messages          force  row level security;
alter table public.message_images    enable row level security;
alter table public.message_images    force  row level security;
alter table public.reviews           enable row level security;
alter table public.reviews           force  row level security;
alter table public.reports           enable row level security;
alter table public.reports           force  row level security;
alter table public.user_blocks       enable row level security;
alter table public.user_blocks       force  row level security;
alter table public.community_posts    enable row level security;
alter table public.community_posts    force  row level security;
alter table public.community_likes    enable row level security;
alter table public.community_likes    force  row level security;
alter table public.community_comments enable row level security;
alter table public.community_comments force  row level security;
alter table public.community_shares   enable row level security;
alter table public.community_shares   force  row level security;

-- ---------------------------------------------------------------------
-- profiles（§7.2 / C-2 は 020_functions のトリガーで列保護）
-- 他人参照は public_profiles ビュー経由（§6.12）。直接は本人のみ。
-- INSERT はトリガー、退会は本人 UPDATE(is_deleted) で扱う。
-- ---------------------------------------------------------------------
create policy "own profile select" on public.profiles
  for select using (id = (select auth.uid()));
create policy "own profile update" on public.profiles
  for update using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- categories（H-1: 公開SELECT）
-- ---------------------------------------------------------------------
create policy "categories read" on public.categories
  for select using (true);

-- ---------------------------------------------------------------------
-- posts / 付随（§7.3 + H-1）
-- ---------------------------------------------------------------------
create policy "posts read" on public.posts
  for select using (not public.is_blocked((select auth.uid()), author_id));
create policy "posts insert own" on public.posts
  for insert with check (author_id = (select auth.uid()));
create policy "posts update own" on public.posts
  for update using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy "posts delete own" on public.posts
  for delete using (author_id = (select auth.uid()));

create policy "post_categories read" on public.post_categories
  for select using (exists(
    select 1 from public.posts p where p.id = post_id
      and not public.is_blocked((select auth.uid()), p.author_id)));
create policy "post_categories write" on public.post_categories
  for all using (exists(
    select 1 from public.posts p where p.id = post_id and p.author_id = (select auth.uid())))
  with check (exists(
    select 1 from public.posts p where p.id = post_id and p.author_id = (select auth.uid())));

create policy "post_images read" on public.post_images
  for select using (exists(
    select 1 from public.posts p where p.id = post_id
      and not public.is_blocked((select auth.uid()), p.author_id)));
create policy "post_images write" on public.post_images
  for all using (exists(
    select 1 from public.posts p where p.id = post_id and p.author_id = (select auth.uid())))
  with check (exists(
    select 1 from public.posts p where p.id = post_id and p.author_id = (select auth.uid())));

create policy "fav own" on public.post_favorites
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "comment read" on public.post_comments
  for select using (not public.is_blocked((select auth.uid()), author_id));
create policy "comment insert" on public.post_comments
  for insert with check (author_id = (select auth.uid()));
create policy "comment delete own" on public.post_comments
  for delete using (author_id = (select auth.uid()));

create policy "post_shares insert" on public.post_shares
  for insert with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- tasks（§7.4 / C-1: posts と突合）
-- 状態更新は complete_task / cancel_task RPC 経由（UPDATEポリシー無し）
-- ---------------------------------------------------------------------
create policy "task read" on public.tasks
  for select using (poster_id = (select auth.uid()) or applicant_id = (select auth.uid()));
create policy "task insert" on public.tasks
  for insert with check (
    applicant_id = (select auth.uid())
    and poster_id <> (select auth.uid())
    and not public.is_blocked((select auth.uid()), poster_id)
    and exists (
      select 1 from public.posts p
      where p.id = post_id
        and p.author_id = poster_id
        and p.type      = poster_side
        and p.status    = 'open'
    )
  );

-- ---------------------------------------------------------------------
-- messages（§7.4 / H-3: open かつ相手にブロックされていない）
-- ---------------------------------------------------------------------
create policy "msg read" on public.messages
  for select using (exists(
    select 1 from public.tasks t where t.id = task_id
      and (t.poster_id = (select auth.uid()) or t.applicant_id = (select auth.uid()))
  ));
create policy "msg insert" on public.messages
  for insert with check (
    sender_id = (select auth.uid())
    and exists(select 1 from public.tasks t where t.id = task_id
      and t.status = 'open'
      and (t.poster_id = (select auth.uid()) or t.applicant_id = (select auth.uid()))
      and not public.is_blocked(
            (select auth.uid()),
            case when t.poster_id = (select auth.uid()) then t.applicant_id else t.poster_id end))
  );
create policy "msg mark read" on public.messages
  for update using (
    sender_id <> (select auth.uid())
    and exists(select 1 from public.tasks t where t.id = task_id
      and (t.poster_id = (select auth.uid()) or t.applicant_id = (select auth.uid())))
  ) with check (sender_id <> (select auth.uid()));

-- message_images（H-1: テーブル自体にも当事者限定）
create policy "msg image row read" on public.message_images
  for select using (exists(
    select 1 from public.tasks t where t.id = task_id
      and (t.poster_id = (select auth.uid()) or t.applicant_id = (select auth.uid()))));
create policy "msg image row insert" on public.message_images
  for insert with check (exists(
    select 1 from public.tasks t where t.id = task_id and t.status = 'open'
      and (t.poster_id = (select auth.uid()) or t.applicant_id = (select auth.uid()))));

-- ---------------------------------------------------------------------
-- reviews（§7.4 / H-2: 公開SELECT廃止・当事者のみ。公開は profile_stats）
-- ---------------------------------------------------------------------
create policy "review read party" on public.reviews
  for select using (reviewer_id = (select auth.uid()) or reviewee_id = (select auth.uid()));
create policy "review insert" on public.reviews
  for insert with check (
    reviewer_id = (select auth.uid())
    and exists(select 1 from public.tasks t
      where t.id = task_id and t.status = 'completed'
        and (t.poster_id = (select auth.uid()) or t.applicant_id = (select auth.uid()))
        and (t.poster_id = reviewee_id or t.applicant_id = reviewee_id)
        and reviewee_id <> (select auth.uid()))
  );
-- UPDATE/DELETE は付与しない（不変）

-- ---------------------------------------------------------------------
-- reports / user_blocks（§7.5）
-- ---------------------------------------------------------------------
create policy "report insert" on public.reports
  for insert with check (reporter_id = (select auth.uid()));
-- SELECT は付与しない（運営 service role のみ）

create policy "block own" on public.user_blocks
  for all using (blocker_id = (select auth.uid())) with check (blocker_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- community（§7.6 + H-1）
-- ---------------------------------------------------------------------
create policy "cposts read" on public.community_posts
  for select using (not public.is_blocked((select auth.uid()), author_id));
create policy "cposts insert" on public.community_posts
  for insert with check (author_id = (select auth.uid()));
create policy "cposts delete own" on public.community_posts
  for delete using (author_id = (select auth.uid()));

create policy "clikes read" on public.community_likes
  for select using (exists(
    select 1 from public.community_posts c where c.id = post_id
      and not public.is_blocked((select auth.uid()), c.author_id)));
create policy "clikes own" on public.community_likes
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "ccomments read" on public.community_comments
  for select using (
    not public.is_blocked((select auth.uid()), author_id)
    and exists(select 1 from public.community_posts c where c.id = post_id
      and not public.is_blocked((select auth.uid()), c.author_id)));
create policy "ccomments insert" on public.community_comments
  for insert with check (author_id = (select auth.uid()));
create policy "ccomments delete own" on public.community_comments
  for delete using (author_id = (select auth.uid()));

create policy "cshares insert" on public.community_shares
  for insert with check (user_id = (select auth.uid()));
