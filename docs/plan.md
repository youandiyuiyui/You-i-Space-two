# You&i Space MVP 要件定義書

支援者×受援者マッチングプラットフォーム
バージョン: 0.1（MVP）／ 作成日: 2026-07-13

---

## 1. プロジェクト概要

### 1.1 目的
地域における相互扶助（老老介護・ひとり親・ヤングケアラー・日常支援など）を、「支援したい人」と「助けを求める人」でマッチングする非営利プラットフォーム。無償の助け合いを前提とし、信頼スコアと＆ポイントで支援を可視化・継続化する。

### 1.2 MVPの狙い
限定参加者による実証運用が可能な最小構成。以下のコア価値を成立させることを最優先とする。

- 投稿（支援 / 受援）とマッチング
- タスク（アプライ）単位の1:1メッセージ（リアルタイム、画像添付）
- タスク完了と相互評価
- 通報・ブロックによる安全担保
- コミュニティ投稿（X風）

### 1.3 モックアップとの関係
添付のHTMLは見た目・画面遷移の参考であり、本番の挙動・データ構造とは異なる。特に以下は本要件で再定義する。

- アカウントは「支援者/受援者」で固定分離しない。1ユーザーが両方の役割を担う。投稿単位で `type`（支援/受援）を持つ。
- 「おすすめの支援者」は、支援側の活動実績（完了タスク数・評価平均）から算出して表示する派生データ。
- 「本日中」区分はMVPでは実装しない。
- 信頼スコア・＆ポイントはMVPでは**評価から算出する参考値（読み取り専用の派生値）**に留め、交換機能・スコア加点ロジックは対象外（後述 §11）。

---

## 2. 技術スタック

| 層 | 技術 | 補足 |
|---|---|---|
| フレームワーク | **Next.js 15（App Router）** | Server Components / Server Actions / Route Handlers を活用 |
| 言語 | **TypeScript**（strict） | 全レイヤで型を通す。`any` 禁止方針 |
| バックエンド / DB | **Supabase**（PostgreSQL） | Auth・Postgres・Realtime・Storage を利用 |
| 認証 | Supabase Auth | メール＋パスワード。メール確認あり |
| リアルタイム | Supabase Realtime | メッセージ・コミュニティの購読 |
| ストレージ | Supabase Storage | 投稿画像・メッセージ画像・コミュニティ画像 |
| デプロイ | **Vercel** | Preview / Production 環境分離 |
| バリデーション | Zod | クライアント/サーバー双方でスキーマ検証 |
| クライアント | `@supabase/ssr` | Cookieベースのセッション（SSR対応） |

### 2.1 主要ライブラリ方針
- Supabaseクライアントは用途で分離する。
  - **ブラウザ用**（`createBrowserClient`）: anon key のみ。
  - **サーバー用**（`createServerClient`）: Cookieからユーザーセッションを引き継ぐ。RLSはユーザー権限で評価される。
  - **管理用**（service role）: §7.4 の条件下のサーバー専用モジュールでのみ生成。

---

## 3. システム構成 / アーキテクチャ

```
[Browser (Next.js Client Components)]
        │  anon key / user session (cookie)
        ▼
[Vercel (Next.js Server: RSC / Server Actions / Route Handlers)]
        │  ①通常: user session を引き継いで Supabase を呼ぶ（RLS適用）
        │  ②例外: service role（サーバー専用・§7.4）
        ▼
[Supabase]
  ├─ Auth
  ├─ PostgreSQL (+ RLS, triggers, functions)
  ├─ Realtime
  └─ Storage (private buckets + storage RLS)
```

原則: **データアクセスは常にRLSが効くユーザーセッション経由**。service role は「RLSでは表現できない管理操作」に限定し、サーバー専用コードに閉じ込める。

---

## 4. 機能要件

### 4.1 認証・アカウント
- メール＋パスワードで新規登録／ログイン／ログアウト。
- 登録時にメール確認リンクを送信（`email_confirmed` まではログイン制限方針は運用で決定）。
- パスワードリセット（メール送信）。
- パスワード変更・メールアドレス変更（メール変更は新アドレスへの確認後に確定 = `verifyBeforeUpdateEmail` 相当）。
- 退会（アカウント削除）: 自分のプロフィール・投稿は削除。メッセージ履歴は相手保護のため残置（後述）。
- 本人確認: 申請フラグを立て、運営が確認後に付与（アプリが自動付与しない）。MVPでは申請受付と状態表示までを実装。

### 4.2 プロフィール
- 表示: ニックネーム（公開）、自己紹介（公開）、評価平均、実績数、本人確認バッジ。
- 非公開: 本名、電話番号（本人のみ閲覧・編集）。
- 編集: ニックネーム・自己紹介・電話番号・アバター。

### 4.3 投稿
- 作成: タイプ（支援 / 受援）、タイトル、都道府県、市区町村、カテゴリ（複数可）、詳細、写真（複数可・任意）。
- カテゴリはUI上で支援/受援に応じて出し分けるが、DB上は共通マスタで管理。
- 一覧: 都道府県・カテゴリで絞り込み。新着順。
- 詳細: 投稿内容、投稿者ニックネーム、カテゴリ、地域を表示。
- 自分の投稿: 編集・削除。
- 投稿へのアクション: **お気に入り**、**シェア（リンクコピー等）**、**コメント**。

### 4.4 タスク（アプライ）
- 他者の投稿に対して「メッセージを送る＝アプライ」を行うと**タスク**が生成される。
- 1投稿に**複数人がアプライ可能**。ただし各アプライは**投稿者⇔アプライ者の1:1**。
- タスクは (投稿, アプライ者) で一意。同一人物の二重アプライは禁止。
- 自分の投稿にはアプライ不可。
- タスクは以下の状態を持つ: `open`（進行中）→ `completed`（完了）／`cancelled`。

### 4.5 メッセージ
- **メッセージルームはタスク単位**（= 投稿者とアプライ者の1:1）。
- テキスト送信、**画像添付**、**リアルタイム更新**。
- 画像は**送信者・受信者（＝タスク参加者2名）以外に見えない**（Storage RLS + 署名URL）。
- メッセージ画面には常に **[完了]（色つき主ボタン）** と **[通報]** を表示。
- **[完了]** を押すと当該タスクが `completed` になり、**両者とも評価画面**へ遷移可能になる（片方が先に押しても、もう一方も評価可能状態になる）。

### 4.6 評価
- タスク完了後、参加者は相手を評価できる（星1〜5 ＋ コメント）。
- 1タスクにつき、1人1回まで（(task_id, reviewer_id) で一意）。
- 評価は被評価者のプロフィールに集計表示（平均・件数）。

### 4.7 通報・ブロック
- 通報: 対象（投稿 / ユーザー / メッセージ等）、理由、詳細。**送信者本人以外は閲覧不可（運営のみサーバー経由で確認）**。相手に通知しない。
- ブロック: 相手の投稿を非表示・メッセージ不可。設定から解除可能。相手に通知しない。

### 4.8 コミュニティ
- 文章＋画像の投稿（X風）。
- 別テーブルで **いいね**・**コメント**・**シェア** を実装。
- タイムライン（新着順）表示。

### 4.9 派生表示（読み取り専用）
- おすすめの支援者: 支援タイプ投稿での完了実績・評価平均から算出（ビュー or サーバー集計）。
- プロフィールの評価平均・件数、実績数。

---

## 5. 非機能要件

| 項目 | 要件 |
|---|---|
| セキュリティ | 全テーブルRLS有効。最小権限。service role はサーバー限定（§7）。 |
| プライバシー | 本名・電話番号・メッセージ画像は本人/当事者のみ。 |
| リアルタイム性 | メッセージは1〜2秒以内に相手へ反映。 |
| 可用性 | Supabase / Vercel のマネージド可用性に準拠。 |
| 入力制限 | 各項目に文字数上限（§8.9）。サーバー側でも検証。 |
| 監査 | `created_at` / `updated_at` を全主要テーブルに付与。 |
| 国際化 | 日本語UI。将来的な多言語は対象外。 |
| ログ | 通報・ブロック等の安全系操作は永続保存。 |

---

## 6. データベース設計（改善版）

### 6.1 設計方針
- 全テーブルの主キーは `uuid`（`gen_random_uuid()`）。
- ユーザー参照は `auth.users(id)` を指す `profiles.id` に統一。
- **profileはauth作成時にトリガーで自動生成**（service role不要）。
- カテゴリは**マスタ＋中間テーブル**でクエリ最適化。
- タイムスタンプは `timestamptz`。
- 削除は基本ハード削除。ただしメッセージは退会時に相手保護のため残す設計（§6.8参照）。

### 6.2 ER概要

```
auth.users ─1:1─ profiles
profiles ─1:N─ posts ─1:N─ post_categories ─N:1─ categories
posts ─1:N─ post_favorites / post_comments / post_shares
posts ─1:N─ post_images
posts ─1:N─ tasks（applicant別）
tasks ─1:N─ messages ─1:N─ message_images
tasks ─1:N─ reviews（1人1件）
profiles ─1:N─ community_posts ─1:N─ community_likes / community_comments / community_shares
profiles ─1:N─ reports（本人のみINSERT/SELECT）
profiles ─1:N─ user_blocks
```

---

### 6.3 profiles（ユーザープロフィール）

| カラム | 型 | 制約 / 説明 |
|---|---|---|
| id | uuid | PK, FK → auth.users(id) ON DELETE CASCADE |
| full_name | text | 本名（**非公開**） |
| nickname | text | NOT NULL, 公開名 |
| bio | text | 自己紹介（公開） |
| email | text | authと同一（同期はトリガー / 参照用） |
| phone | text | 電話番号（**非公開**） |
| avatar_url | text | Storage参照 |
| is_verified | boolean | NOT NULL DEFAULT false（運営付与） |
| verify_requested | boolean | NOT NULL DEFAULT false |
| verify_requested_at | timestamptz | |
| created_at | timestamptz | NOT NULL DEFAULT now() |
| updated_at | timestamptz | NOT NULL DEFAULT now() |

```sql
create table public.profiles (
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
  is_deleted boolean not null default false,        -- 退会=論理削除（§6.8/§8.5）
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

> **[反映: M-6]** ビュー（§6.12）が参照する `is_deleted` 列を DDL に明示。退会は物理削除でなくこのフラグ＋ニックネーム置換（「退会したユーザー」）で表現し、メッセージ履歴を残置して相手の記録を保護する（§8.5）。

**auth作成時の自動生成トリガー（service role不要）:**

```sql
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, nickname)
  values (
    new.id,
    new.email,
    -- [反映: L-2] signup メタデータの nickname は長さ制限した上で採用（空/超過はデフォルトへ）
    coalesce(nullif(left(new.raw_user_meta_data->>'nickname', 40), ''), '利用者')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

> **[反映: H-5]** `force row level security`（§7）は所有者のRLS免除も外すため、`security definer` の `handle_new_user`（および §7.1/§6.7 の definer 関数）は **BYPASSRLS を持つロール（例 `postgres`）を所有者として作成**する必要がある。マイグレーションは `postgres` で流し、CI/自動デプロイで関数所有者が変わらないことを保証する。signup 時点では `auth.uid()` が null で `id = auth.uid()` 型の INSERT ポリシーは張れないため、profile 生成はこの definer トリガー経由に統一する（アプリからの直接 INSERT は行わない）。

**[反映: C-2] 保護列の改ざん防止トリガー（BEFORE UPDATE）:**
RLS は行単位で列を守れないため、本人の自己 UPDATE で `is_verified` 等を書き換えられないよう列保護トリガーを付与する（本人確認バッジの詐称・権限昇格を防止。§4.1）。

```sql
create or replace function public.protect_profile_columns()
returns trigger language plpgsql
security definer set search_path = public
as $$
begin
  if new.is_verified        is distinct from old.is_verified
     or new.verify_requested_at is distinct from old.verify_requested_at
     or new.email           is distinct from old.email
     or new.id              is distinct from old.id
     or new.created_at      is distinct from old.created_at then
    raise exception 'protected column modification not allowed';
  end if;
  new.updated_at := now();
  return new;
end;$$;

create trigger trg_protect_profile
  before update on public.profiles
  for each row execute function public.protect_profile_columns();
```
> `is_verified`・`verify_requested`（承認）は運営が service role（§7.8）経由で付与する。`verify_requested`（申請フラグ）を本人が立てる操作は、専用 RPC か本トリガーの許可列に含める運用で扱う（MVPでは申請受付のみ）。

> **[反映: H-4] email 同期:** `profiles.email` は INSERT 時のみ設定され、`verifyBeforeUpdateEmail`（§4.1）でのメール変更に追随しない。`auth.users` の UPDATE を捉える同期トリガー（definer）で `profiles.email` を更新するか、`profiles.email` を廃して必要時に `auth.users` を参照する設計とする。上記の列保護トリガーが `email` 直接変更を拒否するため、更新はこの同期経路に一本化する。

> 公開プロフィールと非公開情報を分けるため、他ユーザーへは **公開列のみ返すビュー**（`public_profiles`）を用意し、RLSで `full_name` / `phone` / `email` を保護する（§7.2 / §6.12。設計は1案に確定）。

---

### 6.4 categories（カテゴリマスタ）／ post_categories（中間）

```sql
create table public.categories (
  id smallint primary key,
  slug text not null unique,        -- 'elder','parent','young','shopping'...
  label text not null,              -- '老老介護' 等
  applies_to text not null default 'both'  -- 'support' | 'receive' | 'both'（UI出し分け用）
);

create table public.post_categories (
  post_id uuid not null references public.posts(id) on delete cascade,
  category_id smallint not null references public.categories(id),
  primary key (post_id, category_id)
);
```

> `applies_to` で支援/受援に応じたカテゴリのUI出し分けを制御できる。

---

### 6.5 posts（投稿）／ post_images

| カラム | 型 | 制約 / 説明 |
|---|---|---|
| id | uuid | PK |
| author_id | uuid | FK → profiles(id) ON DELETE CASCADE |
| type | text | CHECK IN ('support','receive') |
| title | text | NOT NULL |
| prefecture | text | 都道府県 |
| city | text | 市区町村 |
| detail | text | 詳細 |
| status | text | CHECK IN ('open','closed') DEFAULT 'open' |
| created_at / updated_at | timestamptz | |

```sql
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('support','receive')),
  title text not null check (char_length(title) between 1 and 60),   -- [反映: M-1]
  prefecture text,
  city text check (city is null or char_length(city) <= 40),
  detail text check (detail is null or char_length(detail) <= 800),
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.posts (type, prefecture, created_at desc);

create table public.post_images (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  storage_path text not null,       -- 'post-images/{post_id}/{file}'
  created_at timestamptz not null default now()
);
```

---

### 6.6 投稿へのアクション: post_favorites / post_comments / post_shares

```sql
create table public.post_favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),  -- [反映: M-1]
  created_at timestamptz not null default now()
);

create table public.post_shares (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
```

---

### 6.7 tasks（アプライ = タスク）

**要件対応:**
- 投稿者 / アプライ者 / 投稿者がどっち側か / 評価との紐付け / 完了状態。

| カラム | 型 | 説明 |
|---|---|---|
| id | uuid | PK |
| post_id | uuid | FK → posts(id) |
| poster_id | uuid | 投稿者（denormalize、RLS高速化） |
| applicant_id | uuid | アプライ者 |
| poster_side | text | 投稿者側の役割 'support' or 'receive'（= post.type と同期） |
| status | text | 'open' / 'completed' / 'cancelled' |
| completed_by | uuid | 最初に完了を押した人 |
| completed_at | timestamptz | 完了時刻 |
| created_at | timestamptz | |

```sql
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  poster_id uuid not null references public.profiles(id) on delete cascade,
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  poster_side text not null check (poster_side in ('support','receive')),
  status text not null default 'open' check (status in ('open','completed','cancelled')),
  completed_by uuid references public.profiles(id),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (post_id, applicant_id),           -- 二重アプライ禁止
  check (poster_id <> applicant_id)         -- 自分の投稿にアプライ不可
);
```

**完了処理（片方が押すと両者が評価可能に）:** タスクを `completed` にするだけでよい。評価は「参加者かつ status='completed'」で許可されるため、UI側は `status='completed'` を検知して評価画面へ切り替える（両者に反映）。整合性のため専用RPCを使う。

> **[反映: C-4]** §7.4 の方針で tasks には **UPDATE ポリシーを付与しない**ため、`security invoker` だと関数内 UPDATE が RLS で拒否され毎回 `not found`＝完了不能になる。関数本体で `auth.uid()` による当事者・状態チェックを持つので **`security definer`**（＋`search_path` 固定・実行権限の絞り込み）にする。取消（`cancelled`）用の遷移手段が §4.4 に対して未定義だったため `cancel_task` も同方式で用意する。

```sql
-- 完了
create or replace function public.complete_task(p_task_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.tasks
    set status = 'completed',
        completed_by = auth.uid(),
        completed_at = now()
  where id = p_task_id
    and status = 'open'
    and (poster_id = auth.uid() or applicant_id = auth.uid());
  if not found then
    raise exception 'not allowed or already completed';
  end if;
end;
$$;
revoke all on function public.complete_task(uuid) from public;
grant execute on function public.complete_task(uuid) to authenticated;

-- 取消（当事者いずれかが open のタスクを cancelled に）
create or replace function public.cancel_task(p_task_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.tasks
    set status = 'cancelled'
  where id = p_task_id
    and status = 'open'
    and (poster_id = auth.uid() or applicant_id = auth.uid());
  if not found then
    raise exception 'not allowed or already closed';
  end if;
end;
$$;
revoke all on function public.cancel_task(uuid) from public;
grant execute on function public.cancel_task(uuid) to authenticated;
```

---

### 6.8 messages / message_images

**要件対応:** タスク単位のルーム、リアルタイム、画像添付、画像は当事者のみ。

```sql
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text check (body is null or char_length(body) <= 500),  -- [反映: M-1]
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index on public.messages (task_id, created_at);

create table public.message_images (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,  -- RLS判定用に冗長保持
  storage_path text not null,       -- private bucket: 'message-images/{task_id}/{file}'
  created_at timestamptz not null default now()
);
```

> **退会時のメッセージ残置**: `messages.sender_id` は `on delete cascade` だと退会で相手側の履歴が壊れる。要件（相手の記録を守る）を満たすため、実装では **退会時にメッセージを削除しない**方針とし、`sender_id` を `on delete set null` に変更するか、退会処理でプロフィールを論理削除（`deleted` フラグ）＋ニックネームを「退会したユーザー」に置換する運用を選ぶ。MVPでは後者（論理削除フラグ）を推奨。

---

### 6.9 reviews（評価）

```sql
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  reviewee_id uuid not null references public.profiles(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 500),  -- [反映: M-1]
  created_at timestamptz not null default now(),
  unique (task_id, reviewer_id),            -- 1タスク1人1件
  check (reviewer_id <> reviewee_id)
);
create index on public.reviews (reviewee_id);
```

---

### 6.10 reports（通報）／ user_blocks（ブロック）

```sql
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('post','user','message','comment')),
  target_id uuid,
  target_uid uuid,
  reason text not null check (char_length(reason) <= 100),
  detail text check (detail is null or char_length(detail) <= 500),  -- [反映: M-1]
  created_at timestamptz not null default now()
);

create table public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
```

---

### 6.11 コミュニティ

```sql
create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),  -- [反映: M-1]
  image_path text,                  -- public か signed かは §7.7
  created_at timestamptz not null default now()
);

create table public.community_likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.community_posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),  -- [反映: M-1]
  created_at timestamptz not null default now()
);

create table public.community_shares (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
```

### 6.12 派生ビュー（例）

```sql
-- [反映: C-5] プロフィール公開ビュー（設計を1案に確定）
-- 公開列のみを対象とし、security_invoker=off（所有者=BYPASSRLS ロール権限）で
-- 参照元 profiles の行RLSをバイパスして「他人の公開列」を返す。
-- full_name / phone / email は列に含めないため物理的に漏れない。
create view public.public_profiles
  with (security_invoker = off)
as
  select id, nickname, bio, avatar_url, is_verified, created_at
  from public.profiles
  where is_deleted = false;

revoke all on public.public_profiles from anon, authenticated;
grant select on public.public_profiles to anon, authenticated;

-- 評価集計（公開してよいのは平均・件数のみ。生 reviews は非公開: §7.4 / H-2）
create view public.profile_stats
  with (security_invoker = off)
as
  select reviewee_id as profile_id,
         count(*) as review_count,
         round(avg(stars)::numeric, 2) as avg_stars
  from public.reviews
  group by reviewee_id;

revoke all on public.profile_stats from anon, authenticated;
grant select on public.profile_stats to anon, authenticated;
```

> **[反映: C-5]** 他人のプロフィール（投稿一覧の作者名・コメント者名・コミュニティ投稿者名）は **必ず `public_profiles` を JOIN/参照**する。`profiles` 直参照は本人のみ（§7.2）。以前の本文にあった「`security_invoker=on` ビュー」「単一 uuid を返す `get_public_profile()` 関数」「`profiles` に `using(true)` の SELECT を足す」の3案は破棄する（順に：他人0件で表示破綻／JOIN でスケールしない／本名・電話まで漏洩、のため不可）。Supabase linter は definer ビューを警告するが、公開列限定なので意図通り。

---

## 7. セキュリティ設計（RLS / Storage / service role）

> **大原則**: すべてのテーブルで `ROW LEVEL SECURITY` を有効化し、明示ポリシーを付与する。ポリシー未定義のテーブルは全アクセス拒否になるため、必要なポリシーの付与漏れがないこと。

各テーブルに対して:
```sql
alter table public.<table> enable row level security;
alter table public.<table> force row level security;
```

### 7.1 ヘルパー（ブロック判定など）

> **[反映: C-3]** `is_blocked` を **`security definer`** にする。素の `language sql stable`（invoker）だと、user_blocks の SELECT ポリシー（`blocker_id = auth.uid()` のみ）により「相手が自分をブロックした行」が呼出ユーザーから不可視となり、第2条件が常に false＝**ブロックが片方向しか効かない**（ブロックされた側から相手の投稿・コメント・コミュニティが見えてしまう）。definer 化で全 `user_blocks` 行を参照可能にする（＋`search_path` 固定・実行権限の絞り込み）。

```sql
create or replace function public.is_blocked(a uuid, b uuid)
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists(
    select 1 from public.user_blocks
    where (blocker_id = a and blocked_id = b)
       or (blocker_id = b and blocked_id = a)
  );
$$;
revoke all on function public.is_blocked(uuid, uuid) from public;
grant execute on function public.is_blocked(uuid, uuid) to authenticated;
```
> **[反映: M-5・性能注記]** `is_blocked` は一覧の各行 RLS で評価されるため、`user_blocks(blocker_id, blocked_id)` と逆方向 `(blocked_id, blocker_id)` のインデックスを付与し、ポリシー内では `auth.uid()` を `(select auth.uid())` でラップして初期化子（1回評価）化する最適化を行う。

### 7.2 profiles
- 本人は自分の全列を SELECT/UPDATE 可。
- 他ユーザーは**公開ビュー `public_profiles` 経由のみ**参照（`full_name`/`phone`/`email` は物理的に返らない）。
- 直接 `profiles` への他人SELECTは不可。INSERTはトリガーのみ（アプリからは行わない）。

```sql
-- 本人のみ自分の行を参照・更新
create policy "own profile select" on public.profiles
  for select using (id = auth.uid());
create policy "own profile update" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
-- INSERT/DELETE はアプリから禁止（トリガー / 退会処理で扱う）
```
> **[反映: C-2]** 上記 UPDATE は行単位で全列を許すため、`is_verified`・`verify_requested_at`・`email`・`created_at`・`id` の改ざんは §6.3 の `trg_protect_profile`（BEFORE UPDATE トリガー）で拒否する。バッジ付与は運営が service role 経由（§7.8）でのみ行う。
>
> **[反映: C-5]** 他人の公開プロフィールは §6.12 の **`public_profiles` ビュー1本**に確定（`security_invoker=on` ビュー案・`get_public_profile()` 関数案・`profiles` への `using(true)` SELECT 追加案はいずれも破棄）。`public_profiles` は所有者権限（BYPASSRLS）で公開列のみを返すため、他人参照でも作者名等が解決でき、かつ `full_name`/`phone`/`email` は列に無く物理的に漏れない。

### 7.3 posts / 付随テーブル
```sql
-- posts: 公開閲覧（ただしブロック相手の投稿は除外）
create policy "posts read" on public.posts
  for select using (not public.is_blocked(auth.uid(), author_id));
create policy "posts insert own" on public.posts
  for insert with check (author_id = auth.uid());
create policy "posts update own" on public.posts
  for update using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "posts delete own" on public.posts
  for delete using (author_id = auth.uid());

-- post_favorites: 本人のみ
create policy "fav own" on public.post_favorites
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- post_comments: 閲覧は誰でも（ブロック相手除外）、作成は本人、削除は本人
create policy "comment read" on public.post_comments
  for select using (not public.is_blocked(auth.uid(), author_id));
create policy "comment insert" on public.post_comments
  for insert with check (author_id = auth.uid());
create policy "comment delete own" on public.post_comments
  for delete using (author_id = auth.uid());

-- [反映: H-1] categories: 公開SELECT（無いとカテゴリ一覧・出し分けが空になる）
create policy "categories read" on public.categories
  for select using (true);
-- カテゴリマスタの書き込みは運営のみ（アプリからは付与しない = 全拒否）

-- [反映: H-1] post_categories: 親postが読めれば読める / 書き込みはpost所有者
create policy "post_categories read" on public.post_categories
  for select using (exists(
    select 1 from public.posts p where p.id = post_id
      and not public.is_blocked(auth.uid(), p.author_id)));
create policy "post_categories write" on public.post_categories
  for all using (exists(
    select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()))
  with check (exists(
    select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));

-- [反映: H-1] post_images: 同上
create policy "post_images read" on public.post_images
  for select using (exists(
    select 1 from public.posts p where p.id = post_id
      and not public.is_blocked(auth.uid(), p.author_id)));
create policy "post_images write" on public.post_images
  for all using (exists(
    select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()))
  with check (exists(
    select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));

-- [反映: H-1] post_shares: 閲覧は付与しない（集計は運営/サーバー）、記録は本人INSERTのみ
create policy "post_shares insert" on public.post_shares
  for insert with check (user_id = auth.uid());
```

### 7.4 tasks / messages / reviews（当事者限定）
```sql
-- tasks: 当事者のみ参照。作成はアプライ者本人（自分の投稿は不可）
create policy "task read" on public.tasks
  for select using (poster_id = auth.uid() or applicant_id = auth.uid());
-- [反映: C-1] task insert: denormalize列（poster_id/poster_side）を必ず posts と突合。
-- なりすまし（他人を poster_id に指定した無差別DMルーム生成）と締切済みへのアプライを防止。
create policy "task insert" on public.tasks
  for insert with check (
    applicant_id = auth.uid()
    and poster_id <> auth.uid()
    and not public.is_blocked(auth.uid(), poster_id)
    and exists (
      select 1 from public.posts p
      where p.id = post_id
        and p.author_id = poster_id      -- なりすまし防止（denormalize列の整合）
        and p.type      = poster_side     -- 冗長列 poster_side の整合
        and p.status    = 'open'          -- 締切(closed)投稿へのアプライ禁止
    )
  );
-- 状態更新は complete_task / cancel_task RPC 経由（直接UPDATEポリシーは付与しない）

-- messages: 当事者のみ read / insert
create policy "msg read" on public.messages
  for select using (exists(
    select 1 from public.tasks t where t.id = task_id
      and (t.poster_id = auth.uid() or t.applicant_id = auth.uid())
  ));
-- [反映: H-3] msg insert: sender=自分 かつ 当事者 かつ タスクが open かつ 相手にブロックされていない
create policy "msg insert" on public.messages
  for insert with check (
    sender_id = auth.uid()
    and exists(select 1 from public.tasks t where t.id = task_id
      and t.status = 'open'
      and (t.poster_id = auth.uid() or t.applicant_id = auth.uid())
      and not public.is_blocked(
            auth.uid(),
            case when t.poster_id = auth.uid() then t.applicant_id else t.poster_id end))
  );
-- [反映: H-1] 既読(read_at)更新: 当事者が「自分が送っていない」メッセージに付与
create policy "msg mark read" on public.messages
  for update using (
    sender_id <> auth.uid()
    and exists(select 1 from public.tasks t where t.id = task_id
      and (t.poster_id = auth.uid() or t.applicant_id = auth.uid()))
  ) with check (sender_id <> auth.uid());

-- [反映: H-1] message_images: テーブル自体にも当事者限定RLSを付与（Storage側だけでは不足）
create policy "msg image row read" on public.message_images
  for select using (exists(
    select 1 from public.tasks t where t.id = task_id
      and (t.poster_id = auth.uid() or t.applicant_id = auth.uid())));
create policy "msg image row insert" on public.message_images
  for insert with check (exists(
    select 1 from public.tasks t where t.id = task_id and t.status = 'open'
      and (t.poster_id = auth.uid() or t.applicant_id = auth.uid())));

-- [反映: H-2] reviews: 生レビュー(reviewer_id/reviewee_id/comment)は「誰が誰を支援したか」＝
-- 機微情報のため公開SELECTを廃止。公開参照は集計ビュー profile_stats（平均・件数）に限定。
-- 生レビューは当事者のみ参照可（コメント表示は §6.12 の匿名化ビュー等で別途検討）。
create policy "review read party" on public.reviews
  for select using (reviewer_id = auth.uid() or reviewee_id = auth.uid());
create policy "review insert" on public.reviews
  for insert with check (
    reviewer_id = auth.uid()
    and exists(select 1 from public.tasks t
      where t.id = task_id and t.status = 'completed'
        and (t.poster_id = auth.uid() or t.applicant_id = auth.uid())
        and (t.poster_id = reviewee_id or t.applicant_id = reviewee_id)
        and reviewee_id <> auth.uid())
  );
-- reviews は不変（UPDATE/DELETE ポリシーを付与しない = 全拒否）
```
> **[反映: H-2]** プロフィールに出す評価平均・件数は `profile_stats`（§6.12, 集計のみ）を参照する。`profile_stats` は所有者権限で `reviews` を集計するため、`reviews` 本体を公開しなくても平均・件数を表示できる。個別コメントを公開したい場合は reviewer を匿名化した専用ビューを別途用意し、生 `reviews` は当事者限定を維持する。

### 7.5 reports / user_blocks
```sql
-- reports: 本人のINSERTのみ。SELECTは付与しない（＝一般ユーザーは読めない）
create policy "report insert" on public.reports
  for insert with check (reporter_id = auth.uid());
-- SELECTポリシーを付与しない → 運営はサーバー(service role)でのみ閲覧（§7.7）

-- user_blocks: 本人のみ
create policy "block own" on public.user_blocks
  for all using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());
```

### 7.6 コミュニティ
```sql
create policy "cposts read" on public.community_posts
  for select using (not public.is_blocked(auth.uid(), author_id));
create policy "cposts insert" on public.community_posts
  for insert with check (author_id = auth.uid());
create policy "cposts delete own" on public.community_posts
  for delete using (author_id = auth.uid());

-- [反映: H-1] community_likes: 親postが読めれば読める / 本人のみ増減
create policy "clikes read" on public.community_likes
  for select using (exists(
    select 1 from public.community_posts c where c.id = post_id
      and not public.is_blocked(auth.uid(), c.author_id)));
create policy "clikes own" on public.community_likes
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- [反映: H-1] community_comments: 読み取りはブロック除外、作成/削除は本人
create policy "ccomments read" on public.community_comments
  for select using (
    not public.is_blocked(auth.uid(), author_id)
    and exists(select 1 from public.community_posts c where c.id = post_id
      and not public.is_blocked(auth.uid(), c.author_id)));
create policy "ccomments insert" on public.community_comments
  for insert with check (author_id = auth.uid());
create policy "ccomments delete own" on public.community_comments
  for delete using (author_id = auth.uid());

-- [反映: H-1] community_shares: 記録は本人INSERTのみ（閲覧は付与しない=集計はサーバー）
create policy "cshares insert" on public.community_shares
  for insert with check (user_id = auth.uid());
```

### 7.7 Storage（バケットとポリシー）

| バケット | 公開/非公開 | 用途 | アクセス制御 |
|---|---|---|---|
| `post-images` | 非公開 | 投稿写真 | 投稿は誰でも見るため、**署名URL**をサーバーで発行 or 投稿と同権限のRLS |
| `message-images` | **非公開（厳格）** | メッセージ写真 | **タスク参加者のみ**。署名URLもサーバーで参加者確認後に発行 |
| `community-images` | 公開 | コミュニティ画像 | 読み取り公開・書き込みは本人パスのみ |
| `avatars` | 公開 | アバター | 読み取り公開・書き込みは本人パスのみ |

> **[反映: L-4] storage_path 規約の統一:** `storage.foldername(name)` は **バケット名を含まない** object name を分解する。したがって message-images RLS の `(storage.foldername(name))[1] = task_id` を成立させるため、object name（`name`）は **バケット名を含めず** `{task_id}/{file}` とする。DDL 例の `post_images.storage_path = 'post-images/{post_id}/{file}'` のようにバケット名を含める表記は誤解のもと。**全バケットで「保存する object name はバケット名を含めない（`{scope_id}/{file}`）」に統一**し、DB に持つ `storage_path` も同一規約で揃える。

**message-images のStorage RLS（当事者のみ）:**
object name 規約を `{task_id}/{file}`（バケット `message-images`）とし、`storage.objects` にポリシーを付与。

```sql
-- 読み取り: パス先頭の task_id の参加者のみ
create policy "msg image read" on storage.objects
  for select using (
    bucket_id = 'message-images'
    and exists(
      select 1 from public.tasks t
      where t.id::text = (storage.foldername(name))[1]
        and (t.poster_id = auth.uid() or t.applicant_id = auth.uid())
    )
  );
-- 書き込み: 参加者のみ、かつ自分がsenderのタスク
create policy "msg image write" on storage.objects
  for insert with check (
    bucket_id = 'message-images'
    and exists(
      select 1 from public.tasks t
      where t.id::text = (storage.foldername(name))[1]
        and (t.poster_id = auth.uid() or t.applicant_id = auth.uid())
    )
  );
```
> 画像URLは**署名URL（短TTL）**で配布し、公開URLを使わない。署名URL発行はサーバー（Route Handler / Server Action）で、要求者がタスク参加者であることを確認してから行う。
>
> **[反映: M-3]** post-images も非公開バケットのため、一覧 N 件×画像で署名URLを都度発行するとコストが嵩む。一覧では **サムネのみ表示＋署名URLをバッチ発行（`createSignedUrls`）** し、TTL 内は再利用する。ブロック相手の投稿除外は posts / post_images の RLS 側で担保されるため、Storage 署名発行前にアプリ側で二重に弾く必要はない（ただし発行対象は RLS で読めた投稿の画像に限定する）。
>
> **[反映: M-4]** message-images の Storage ポリシーは SELECT/INSERT のみ定義。**UPDATE/DELETE は未定義＝拒否**（当事者でも上書き・削除不可）で概ね安全側。投稿/タスク削除時の画像掃除は、当事者操作ではなく **サーバー（Server Action / 定期ジョブ）側で service role により削除**するフローを別途用意する（クライアントに削除権限を与えない）。

### 7.8 service role key の取り扱い（最重要）

**基本方針: 極力使わない。使う場合はサーバー専用に完全隔離する。**

1. **環境変数の分離**
   - `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` … クライアント配布可。
   - `SUPABASE_SERVICE_ROLE_KEY` … **`NEXT_PUBLIC_` を絶対に付けない**。Vercelの Server 環境変数にのみ設定。
2. **サーバー専用モジュールに封じる**
   - `import "server-only";` を付けたモジュール（例 `lib/supabase/admin.ts`）でのみ生成。Client Componentからのimportはビルドで失敗させる。
   ```ts
   // [反映: L-1] URL/KEY を素直に検証してから生成（難読な三項を排除）
   import "server-only";
   import { createClient } from "@supabase/supabase-js";

   const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
   const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
   if (!url || !serviceRoleKey) {
     throw new Error("Supabase admin client requires URL and SERVICE_ROLE_KEY");
   }

   export const supabaseAdmin = createClient(url, serviceRoleKey, {
     auth: { persistSession: false, autoRefreshToken: false },
   });
   ```
3. **呼び出し前に必ず認可チェック**
   - service role はRLSを**バイパス**するため、Route Handler / Server Action の冒頭で「ユーザーセッション取得 → 権限（例: 運営ロール）確認」を行ってから実行。無認可では絶対に到達させない。
4. **返却データの最小化**
   - service role経由の結果をそのままクライアントに流さない。必要列のみ整形して返す。
5. **使用箇所を限定（MVPで想定される唯一の用途）**
   - 運営による**通報の閲覧**・**本人確認の承認**（管理画面 / 管理API）。
   - これ以外の一般機能は**必ずユーザーセッション＋RLS**で実装する。
6. **禁止事項**
   - service role keyをレスポンス・ログ・クライアントバンドル・エラーメッセージに含めない。
   - `middleware` やEdgeでの不要な読み込みを避ける（漏洩面積の縮小）。
7. **代替の徹底**
   - 「auth作成時のprofile作成」は service role ではなく**DBトリガー**（§6.3）で実現。「集計」は**ビュー / RPC（security invoker）**で実現し、service roleを避ける。

---

## 8. 補足仕様

### 8.1 認証フロー
1. 登録 → `auth.users` 作成 → トリガーで `profiles` 生成 → 確認メール送信。
2. ログイン → Cookieセッション（`@supabase/ssr`）。
3. サーバー側は毎リクエストでセッション検証。保護ページはRSCで未ログインをリダイレクト。

### 8.2 リアルタイム設計
- `messages` を `task_id` でチャンネル購読（当事者のみRLSで受信可）。
- `community_posts` / `community_comments` / `community_likes` をタイムライン購読。
- Realtimeでも**RLSが適用**される設定（`replica identity` と publication 設定を有効化）。
- **[反映: M-7] anon（未ログイン）アクセス範囲:** `posts read` 等は `auth.uid()` が null でも `is_blocked` が false のため通り、公開ブラウジングが可能になる。MVPでは**投稿一覧・詳細・コミュニティの閲覧は anon 許可、アクション（アプライ/メッセージ/いいね/コメント/評価/通報/お気に入り）は要ログイン**を既定とする。Realtime publication に anon が乗る範囲（購読可能なテーブル）を明示し、当事者限定テーブル（messages 等）が anon に露出しないことを確認する。ページ側でも保護ルートは RSC で未ログインをリダイレクトする。

### 8.3 マッチング/絞り込み
- 一覧は `posts.type`・`prefecture`・`category` で絞り込み。
- カテゴリ絞り込みは `post_categories` を JOIN。
- ブロック相手の投稿はRLSで自動除外。

### 8.4 完了→評価のUI連携
- メッセージ画面は `tasks.status` を購読。`completed` を検知したら両者を評価UIへ。
- 自分が既に評価済みか（`reviews` の (task_id, reviewer_id) 存在）で表示切替。

### 8.5 退会処理
- 推奨: プロフィール論理削除（`is_deleted=true`＋ニックネーム置換）＋自分の投稿削除。メッセージは残置。
- 認可: 再認証後にサーバー経由で実行。auth.users削除はサーバーで行う（必要時のみservice role、§7.8の手順順守）。

### 8.6 バリデーション（Zod, 例）
- 投稿: title 1–60 / detail 0–800 / prefecture は都道府県enum。
- メッセージ: body ≤ 500。
- 評価: stars 1–5 / comment ≤ 500。
- 通報 detail ≤ 500 / プロフィール bio ≤ 200。
- クライアントとサーバー双方で同一スキーマを共有。

### 8.7 想定ディレクトリ構成（例）
```
app/
  (auth)/login, signup
  (main)/posts, posts/[id]
  (main)/tasks/[id]        # メッセージルーム
  (main)/community
  (main)/profile, settings
  api/                     # Route Handlers（署名URL発行, 管理API等）
lib/
  supabase/client.ts       # browser (anon)
  supabase/server.ts       # server (user session)
  supabase/admin.ts        # server-only (service role) ※§7.8
  validation/*.ts          # zod schemas
  db/*.ts                  # クエリ関数
supabase/
  migrations/*.sql         # DDL + RLS
```

### 8.8 環境変数一覧
| 変数 | スコープ | 内容 |
|---|---|---|
| NEXT_PUBLIC_SUPABASE_URL | Client/Server | プロジェクトURL |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Client/Server | anon key |
| SUPABASE_SERVICE_ROLE_KEY | **Server only** | service role（§7.8） |

### 8.9 文字数上限（サーバーでも強制）
title 60 / detail 800 / city・area 40 / nickname 40 / bio 200 / message 500 / report 500。

---

## 9. データ整合性・制約まとめ
- 二重アプライ禁止: `tasks (post_id, applicant_id)` UNIQUE。
- 自己アプライ禁止: `tasks` CHECK ＋ RLS。
- **[反映: C-1] タスクの denormalize 列整合:** `tasks.poster_id = posts.author_id` かつ `tasks.poster_side = posts.type` を INSERT RLS で強制（なりすまし防止）。
- 1タスク1評価: `reviews (task_id, reviewer_id)` UNIQUE。
- 評価は完了タスクの当事者のみ（RLS）。生レビューは当事者限定・公開は集計のみ（H-2）。
- 通報は本人INSERTのみ・一般SELECT不可。
- **[反映: L-3] 通報 target 整合性:** `target_type` と `target_id`/`target_uid` の対応（例 `post` なら `posts` に存在）はDB制約では強制せず、**運営閲覧時に dangling を許容**する（対象が削除済みでも通報記録は保持する方針）。アプリ層で送信時に対象存在を確認する。
- **[反映: L-5] 評価対象の固定:** `reviews.reviewee_id` は当事者いずれかを許容し `<> auth.uid()` で担保する（現行方式で可）。UI では相手 uuid を固定入力し、任意指定を避けて事故を減らす。

---

## 10. MVPスコープ

**含む:** 認証、プロフィール、投稿CRUD＋お気に入り/コメント/シェア、タスク（複数アプライ）、タスク単位1:1メッセージ（リアルタイム・画像）、完了→相互評価、通報・ブロック、コミュニティ（投稿/いいね/コメント/シェア）、本人確認申請、退会。

**含まない（対象外）:** ＆ポイント交換・スコア加点ロジック、証明書発行、行政連携、地図の高度な位置精度、プッシュ通知、管理画面のフル機能（通報閲覧・本人確認承認は最小限のサーバーAPIのみ）。

---

## 11. 今後の拡張（参考）
- 信頼スコア/＆ポイントの加点・交換基盤（別テーブル `point_transactions`）。
- 運営管理ダッシュボード（通報対応・本人確認承認のUI）。
- 通知（メール/プッシュ）。
- 地図の位置情報最適化・近接検索（PostGIS）。

---

## 12. 主要な設計判断（元DB設計からの変更点）
1. **profile自動生成をservice roleからDBトリガーへ** … キー露出リスクを排除。
2. **カテゴリをtext配列でなくマスタ＋中間テーブルへ** … 絞り込み・出し分けを健全化。
3. **タスクの完了は単一status更新で両者評価可能に** … 要件（片方完了で両者評価）をシンプルに実現。
4. **メッセージ写真をprivateバケット＋Storage RLS＋署名URLで当事者限定に** … 要件の閲覧制限を担保。
5. **通報はINSERT専用・SELECT不可** … 一般ユーザーからの閲覧を遮断、運営はサーバー限定。
6. **退会時のメッセージ残置を論理削除で表現** … 相手の記録保護と整合。
7. **公開プロフィールと非公開情報を分離**（本名・電話・メールを他者から遮断）。

---

## 13. フィードバック#1 の反映結果（`docs/feedback1.md`）

各指摘を妥当性評価した上で、**取り入れたもの**と**取り入れなかった／注記に留めたもの**を明示する。

### 13.1 取り入れた（本文DDL/ポリシーに反映済み）
| ID | 内容 | 反映箇所 | 判定理由 |
|---|---|---|---|
| C-1 | task insert で poster_id/poster_side/status を posts と突合 | §7.4, §9 | denormalize列は元テーブル未検証だと「なりすましDMルーム生成」が成立。実脆弱性。 |
| C-2 | profiles 保護列（is_verified等）の改ざん防止トリガー | §6.3, §7.2 | 行RLSは列を守れず、バッジ自己付与＝権限昇格。 |
| C-3 | `is_blocked` を security definer 化 | §7.1 | invoker だと相手のブロック行が不可視でブロックが片方向化。 |
| C-4 | `complete_task` を security definer 化＋`cancel_task` 追加 | §6.7 | UPDATEポリシー不在＋invoker で完了が毎回失敗。cancelled 遷移手段も欠落。 |
| C-5 | `public_profiles` を definer ビュー1本に確定（3案破棄） | §6.12, §7.2 | 案の混在で他人ニックネーム表示が破綻。 |
| H-1 | 未定義ポリシーの明示（categories/post_categories/post_images/post_shares/message_images/community_*/read_at） | §7.3, §7.4, §7.6 | RLS有効化のみ＝全拒否で機能停止。 |
| H-2 | 生 reviews の公開SELECT廃止・公開は集計のみ | §6.12, §7.4 | 「誰が誰を支援したか」＋コメントが機微。センシティブ層向けに必須。 |
| H-3 | msg insert にブロック検査（＋open状態）追加 | §7.4 | §4.7「ブロック＝メッセージ不可」と整合。 |
| H-4 | email 同期方針の明記 | §6.3 | INSERTトリガーのみで変更後に旧値残留。 |
| H-5 | force RLS 下の definer 関数所有者（BYPASSRLS）明記 | §6.3 | 環境依存で profile 自動生成が失敗し得る。 |
| M-1 | 主要text列にDBレベル `char_length` CHECK | §6.3/6.5/6.6/6.8/6.9/6.10/6.11 | service role・別クライアント経由の多層防御。 |
| M-2 | definer 関数の `search_path=public` 固定 | §6.7, §7.1 | search_path ハイジャック対策（C-3/C-4に内包）。 |
| M-6 | `profiles.is_deleted` 列の追加 | §6.3 | ビューが参照する列がDDLに欠落＝実矛盾。 |
| L-1 | admin.ts スニペットの可読化 | §7.8 | 難読な三項を素直な検証へ。 |
| L-4 | storage object name 規約の統一（バケット名を含めない） | §7.7 | `storage.foldername` 仕様との食い違いでRLS判定が破綻し得る。 |

### 13.2 注記に留めた（妥当だが仕様確定は運用判断）
- **M-3**（post-images 署名URLの一覧コスト）→ §7.7 に「サムネ＋バッチ発行」方針を注記。
- **M-4**（Storage の UPDATE/DELETE 未定義）→ §7.7 に「未定義=拒否で安全側、掃除はサーバー側」を注記。
- **M-5**（is_blocked のRLS性能）→ §7.1 に index＋`(select auth.uid())` 最適化を注記。
- **M-7**（anon アクセス範囲）→ §8.2 に「閲覧anon可・アクション要ログイン」を既定として注記。
- **L-2**（signup nickname 検証）→ §6.3 の `handle_new_user` に長さ制限を反映。
- **L-3**（reports target 整合）→ §9 に「dangling 許容・アプリ層で確認」を明記。
- **L-5**（reviewee 固定）→ §9 に「現行方式で可、UIで相手uuid固定」を明記。

### 13.3 総評
本フィードバックの核心は「**denormalize列の未検証**（C-1）」「**行RLSで列を守れない**（C-2）」「**security definer の付け忘れ**（C-3/C-4）」の3類型で、いずれも実装前に潰すべき正当な指摘だった。骨格（RLS主・service role例外）は不変のまま、上記を反映して MVP の安全性・整合性を担保する。

---

## 14. UIデザイン（参照先）

本書はデザインコードを内包しない（肥大化回避）。UI・コンポーネントの見た目は別ディレクトリを参照する。

- **確定デザイン（正）**: `docs/reference/design.html`（静的モックアップ。ピクセル値・色・挙動の最終根拠）。
- **実装用リファレンス**: `docs/reference/design/`（design.html の CSS を**コンポーネント別に分割**したもの＋ガイド）。
  - `README.md` … デザイン言語・トークン表・コンポーネント一覧・アイコン・**MVPスコープとの整合表**・Next.js実装メモ。
  - `tokens.css`（最初に読む）／`buttons` `forms` `avatar` `cards` `navigation` `messaging` `overlays` `auth-onboarding` `screens` の各CSS／`icons.svg`／`reference-only.css`（MVP対象外の見た目）。

**優先順位**: 見た目は上記デザインに従い、**機能・データ構造・権限・スコープは本書（plan.md）が優先**する。両者が食い違う代表例（信頼スコア＝読み取り専用の派生値、＆ポイント交換／地図／「本日中」＝MVP対象外、役割はアカウント固定でなく投稿単位の `type`）は `docs/reference/design/README.md` §6 に整理済み。