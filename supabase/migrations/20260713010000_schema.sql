-- =====================================================================
-- You&i Space — Schema (plan.md §6 + feedback1 §13 反映)
-- 主キーは uuid、タイムスタンプは timestamptz、主要 text 列に長さ CHECK。
-- =====================================================================

-- ---------------------------------------------------------------------
-- profiles（§6.3 / M-6 is_deleted / M-1 長さCHECK）
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (full_name is null or char_length(full_name) <= 60),
  nickname text not null default '利用者' check (char_length(nickname) <= 40),
  bio text check (bio is null or char_length(bio) <= 200),
  email text,
  phone text check (phone is null or char_length(phone) <= 20),
  avatar_url text,
  is_verified boolean not null default false,
  verify_requested boolean not null default false,
  verify_requested_at timestamptz,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- categories（§6.4）＋ マスタ初期データ
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id smallint primary key,
  slug text not null unique,
  label text not null,
  applies_to text not null default 'both' check (applies_to in ('support','receive','both'))
);

insert into public.categories (id, slug, label, applies_to) values
  (1, 'elder',    '老老介護',       'both'),
  (2, 'parent',   'ひとり親',       'both'),
  (3, 'young',    'ヤングケアラー', 'both'),
  (4, 'daily',    '日常支援',       'both'),
  (5, 'shopping', '買い物代行',     'both'),
  (6, 'medical',  '通院付き添い',   'both'),
  (7, 'moving',   '移動支援',       'both'),
  (8, 'house',    '家事補助',       'both')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- posts / post_categories / post_images（§6.5）
-- ---------------------------------------------------------------------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('support','receive')),
  title text not null check (char_length(title) between 1 and 60),
  prefecture text check (prefecture is null or char_length(prefecture) <= 10),
  city text check (city is null or char_length(city) <= 40),
  detail text check (detail is null or char_length(detail) <= 800),
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists posts_type_pref_created_idx
  on public.posts (type, prefecture, created_at desc);
create index if not exists posts_author_idx on public.posts (author_id);

create table if not exists public.post_categories (
  post_id uuid not null references public.posts(id) on delete cascade,
  category_id smallint not null references public.categories(id),
  primary key (post_id, category_id)
);

create table if not exists public.post_images (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  storage_path text not null,          -- object name: '{post_id}/{file}'（バケット名は含めない: L-4）
  created_at timestamptz not null default now()
);
create index if not exists post_images_post_idx on public.post_images (post_id);

-- ---------------------------------------------------------------------
-- 投稿アクション（§6.6）
-- ---------------------------------------------------------------------
create table if not exists public.post_favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists post_comments_post_idx on public.post_comments (post_id, created_at);

create table if not exists public.post_shares (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- tasks（§6.7 / C-1 は RLS 側で posts 突合）
-- ---------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  poster_id uuid not null references public.profiles(id) on delete cascade,
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  poster_side text not null check (poster_side in ('support','receive')),
  status text not null default 'open' check (status in ('open','completed','cancelled')),
  completed_by uuid references public.profiles(id),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (post_id, applicant_id),
  check (poster_id <> applicant_id)
);
create index if not exists tasks_poster_idx on public.tasks (poster_id, created_at desc);
create index if not exists tasks_applicant_idx on public.tasks (applicant_id, created_at desc);

-- ---------------------------------------------------------------------
-- messages / message_images（§6.8）
-- ---------------------------------------------------------------------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text check (body is null or char_length(body) <= 500),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists messages_task_created_idx on public.messages (task_id, created_at);

create table if not exists public.message_images (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,   -- RLS判定用に冗長保持
  storage_path text not null,          -- object name: '{task_id}/{file}'
  created_at timestamptz not null default now()
);
create index if not exists message_images_task_idx on public.message_images (task_id);

-- ---------------------------------------------------------------------
-- reviews（§6.9）
-- ---------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  reviewee_id uuid not null references public.profiles(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 500),
  created_at timestamptz not null default now(),
  unique (task_id, reviewer_id),
  check (reviewer_id <> reviewee_id)
);
create index if not exists reviews_reviewee_idx on public.reviews (reviewee_id);

-- ---------------------------------------------------------------------
-- reports / user_blocks（§6.10）
-- ---------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('post','user','message','comment')),
  target_id uuid,
  target_uid uuid,
  reason text not null check (char_length(reason) <= 100),
  detail text check (detail is null or char_length(detail) <= 500),
  created_at timestamptz not null default now()
);

create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
-- is_blocked の両方向参照を高速化（M-5）
create index if not exists user_blocks_blocked_idx on public.user_blocks (blocked_id, blocker_id);

-- ---------------------------------------------------------------------
-- community（§6.11）
-- ---------------------------------------------------------------------
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  image_path text,
  created_at timestamptz not null default now()
);
create index if not exists community_posts_created_idx on public.community_posts (created_at desc);

create table if not exists public.community_likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.community_posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists community_comments_post_idx on public.community_comments (post_id, created_at);

create table if not exists public.community_shares (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
