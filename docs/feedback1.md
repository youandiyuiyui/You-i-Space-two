# plan.md 検証フィードバック #1

対象: `docs/plan.md`（You&i Space MVP 要件定義書 v0.1）
観点: バグ / セキュリティ / 権限昇格 / 機能破綻の有無
結論: **全体設計の方向性は良好**（RLS大原則・service role隔離・trigger方式は妥当）。ただし **実装するとそのまま脆弱性・機能停止になる箇所が複数** あります。特に §Critical は着手前に必ず反映してください。

凡例: 🔴 Critical（要修正 / 脆弱性・機能停止） 🟠 High 🟡 Medium 🟢 Low・補足

---

## 🔴 Critical

### C-1. tasks INSERT が `poster_id` / `poster_side` を検証しておらず「なりすまし＆無差別DM」が可能

§7.4 の task insert ポリシー:

```sql
create policy "task insert" on public.tasks
  for insert with check (
    applicant_id = auth.uid()
    and poster_id <> auth.uid()
    and not public.is_blocked(auth.uid(), poster_id)
  );
```

`poster_id`・`poster_side`・`post_id` はクライアントが自由に指定でき、**`poster_id` が対象投稿の作者（`posts.author_id`）と一致することを一切検証していません**。

**攻撃シナリオ:** 悪意あるユーザーが `applicant_id = 自分`, `poster_id = 任意の被害者`, `post_id = 任意の投稿` でタスクを作成 → §6.8 の messages RLS は「`poster_id = auth.uid() or applicant_id = auth.uid()`」しか見ないため、**被害者本人の同意なくメッセージルームが成立し、被害者の受信箱に届く**。ブロックしていても C-3 のバグと相まってすり抜けます。

**修正:** `poster_id` と `poster_side`、投稿の募集状態を投稿テーブルから引き当てて検証する。

```sql
create policy "task insert" on public.tasks
  for insert with check (
    applicant_id = auth.uid()
    and poster_id <> auth.uid()
    and not public.is_blocked(auth.uid(), poster_id)
    and exists (
      select 1 from public.posts p
      where p.id = post_id
        and p.author_id = poster_id           -- なりすまし防止
        and p.type      = poster_side          -- 冗長列の整合
        and p.status    = 'open'               -- 締切済みへのアプライ禁止
    )
  );
```

denormalize した列（`poster_id`/`poster_side`）を信用する設計は必ず「元テーブルと一致」を強制すること。

---

### C-2. profiles UPDATE ポリシーが列単位で保護されておらず `is_verified` を自己付与できる

§7.2:

```sql
create policy "own profile update" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
```

RLS は行単位のため、本人は自分の行の **全列** を更新できます。§4.1 では本人確認バッジは「運営が確認後に付与、アプリが自動付与しない」ですが、このポリシーだと **ユーザーが自分で `is_verified = true` に更新でき、認証バッジを詐称できます**（信頼スコアの根幹が崩れる）。`verify_requested_at` 改ざん、`email` の実体との乖離も同様。

**修正（いずれか）:**
- BEFORE UPDATE トリガーで保護列の変更を拒否（推奨・確実）:

```sql
create or replace function public.protect_profile_columns()
returns trigger language plpgsql as $$
begin
  if new.is_verified is distinct from old.is_verified
     or new.verify_requested_at is distinct from old.verify_requested_at
     or new.email is distinct from old.email
     or new.created_at is distinct from old.created_at then
    raise exception 'protected column modification not allowed';
  end if;
  new.updated_at := now();
  return new;
end;$$;

create trigger trg_protect_profile
  before update on public.profiles
  for each row execute function public.protect_profile_columns();
```

- もしくは列 GRANT を絞る（`revoke update (is_verified, ...) on profiles from authenticated;`）。
- `is_verified` の付与は運営が service role 経由（§7.8）でのみ実施。

---

### C-3. `is_blocked()` が「相手が自分をブロックした行」を読めず、片方向しか効かない

§7.1 の `is_blocked` は `language sql stable`（**security definer ではない**）で、`user_blocks` を参照します。ところが §7.5 の user_blocks ポリシーは:

```sql
create policy "block own" on public.user_blocks
  for all using (blocker_id = auth.uid()) ...
```

つまり **`blocker_id = 自分` の行しか SELECT できません**。`is_blocked(me, other)` の中の第2条件「`blocker_id = other and blocked_id = me`（＝相手が自分をブロック）」の行は RLS で見えず、**常に false になります**。

結果: **「相手にブロックされた側」からは相手の投稿・コメント・コミュニティが従来通り見えてしまう**（§4.7 の相互非表示・ハラスメント防止が機能しない）。C-1 のタスク作成すり抜けにも寄与。

**修正:** `is_blocked` を `security definer` にして全 `user_blocks` 行を参照可能にする（＋search_path固定）。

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
revoke all on function public.is_blocked(uuid,uuid) from public;
grant execute on function public.is_blocked(uuid,uuid) to authenticated;
```

---

### C-4. `complete_task` が `security invoker` なのに tasks に UPDATE ポリシーが無く、完了処理が必ず失敗する

§6.7:

```sql
create or replace function public.complete_task(p_task_id uuid)
returns void language plpgsql security invoker as $$
begin
  update public.tasks set status='completed', ... where id=p_task_id and status='open' and (...);
  if not found then raise exception 'not allowed or already completed'; end if;
end;$$;
```

`security invoker` は呼び出しユーザー権限で実行され RLS が適用されます。§7.4 のコメント通り tasks には **UPDATE ポリシーを付与しない** 方針なので、この `update` は RLS で拒否 → **`not found` → 毎回例外**。完了（§4.5 のコア機能）が動きません。

**修正:** 内部で `auth.uid()` による当事者チェックを持っているので `security definer` にする（＋search_path固定、実行権限を絞る）。

```sql
create or replace function public.complete_task(p_task_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$ ... 同じ本体 ... $$;
revoke all on function public.complete_task(uuid) from public;
grant execute on function public.complete_task(uuid) to authenticated;
```

同様に「タスクの取消（`cancelled`）」用の RPC / ポリシーが未定義（§4.4 に状態はあるが遷移手段が無い）。`cancel_task` も同方式で用意すること。

---

### C-5. `public_profiles` の設計が矛盾しており、他人のニックネーム表示（投稿一覧・コメント・コミュニティ）が破綻する

- §6.12 は素の view、§7.2 本文は「他人閲覧用に **`security_invoker=on`** のビュー推奨」、同注記は「`get_public_profile(uuid)` 関数推奨」と **3案が混在** しています。
- profiles の SELECT ポリシーは `id = auth.uid()`（本人のみ）。ここで view を **`security_invoker=on`** にすると、参照元 profiles の RLS が呼出ユーザーで評価され **他人の行は0件** → 投稿一覧の作者名・コメント者名・コミュニティ投稿者名が一切出せません。
- 逆に単一 uuid を返す `get_public_profile()` 関数では、投稿一覧（N件）の作者名を JOIN で解決できずスケールしません。

**修正（推奨: 公開列だけの definer ビュー1本に統一）:**

```sql
create view public.public_profiles
  with (security_invoker = off)          -- 所有者(bypassrls)権限で公開列のみ返す
as
  select id, nickname, bio, avatar_url, is_verified, created_at
  from public.profiles
  where coalesce(is_deleted, false) = false;

revoke all on public.public_profiles from anon, authenticated;
grant select on public.public_profiles to anon, authenticated;
```

`full_name`/`phone`/`email` は列に含めないので物理的に漏れません。**アプリ側は他人の情報を必ず `public_profiles` 経由で JOIN/参照** する（`profiles` 直参照は本人のみ）。3案併記をやめ、この1案に確定してください。
（Supabase の linter は security definer ビューを警告しますが、公開列限定なら意図通り。`profiles` に `using(true)` の SELECT ポリシーを足す案は本名・電話まで漏れるので **不可**。）

---

## 🟠 High

### H-1. RLS 有効化のみでポリシー未定義のテーブルが多数 → 全拒否で機能停止

§7 の大原則「ポリシー未定義＝全拒否」に対し、以下のテーブル/操作のポリシーが本文に**明記されていません**。実装時の付与漏れ＝機能停止になります。少なくとも以下を列挙・定義してください。

- `categories`：**公開 SELECT ポリシー必須**（無いとカテゴリ一覧・出し分けが空になる）。
  ```sql
  create policy "categories read" on public.categories for select using (true);
  ```
- `post_categories` / `post_images`：親 posts が読めれば読める SELECT、書き込みは post 所有者（§7.3注記のみで DDL 化されていない）。
- `post_shares`：INSERT/SELECT ポリシー未定義。
- `message_images`：**テーブル自体の RLS ポリシー**が未定義（Storage 側だけ記載）。当事者のみ SELECT/INSERT を付与。
- `reviews`：DELETE/UPDATE を付与しない前提を明記（不変にするなら明示）。
- `community_likes` / `community_comments` / `community_shares`：`author/user 本人チェックで付与` としか書かれていない。読み取り（ブロック除外）を含め DDL 化。
- `messages` の `read_at` 更新：既読を付ける UPDATE ポリシーが無い（§6.8 に列はあるが更新手段が無い）。

### H-2. reviews の公開 SELECT がプライバシーを漏らす

```sql
create policy "review read" on public.reviews for select using (true);
```

`reviews` は `reviewer_id`・`reviewee_id`・`comment` を含み、全公開だと **「誰が誰を評価したか（＝1:1で支援関係があった事実）」と評価コメント全文が誰でも取得可能**。本サービスはヤングケアラー・ひとり親等のセンシティブ属性を扱うため、**支援関係の存在自体が機微情報**です。

**修正:** 生 `reviews` の公開参照はやめ、
- プロフィール表示には集計ビュー `profile_stats`（平均・件数のみ）を公開、
- 生レビュー（コメント込み）は当事者のみ、または reviewer 匿名化した公開ビューに限定。

### H-3. messages INSERT がタスク状態・ブロックを見ない

§7.4 の msg insert は「当事者かつ sender=自分」だけを見ており、`tasks.status`（`cancelled`/`completed` 後も送信可）や、後からブロックした相手への送信を **禁止していません**。§4.7「ブロック＝メッセージ不可」と整合させるため、`status='open'` チェックと `not is_blocked(...)` を追加検討。

### H-4. profiles の email がメール変更時に同期されない

§6.3 は「email はトリガーで同期」とあるが、定義されているのは **INSERT トリガー（`handle_new_user`）のみ**。§4.1 の `verifyBeforeUpdateEmail` でメール変更しても `profiles.email` が旧値のまま残ります。`auth.users` 更新を捉える同期トリガー、または `profiles.email` を廃し必要時 `auth.users` を参照する設計に。

### H-5. handle_new_user と force RLS の関係を確認（環境依存で profile 自動生成が失敗し得る）

§7 は全テーブルに `force row level security` を課します。force は「テーブル所有者の RLS 免除」を外すため、`handle_new_user`（security definer）で `profiles` へ INSERT する際、**関数所有ロールが BYPASSRLS を持たない場合、INSERT ポリシー不在で拒否**されます（signup 時点では `auth.uid()` も null で、id=auth.uid() 型の INSERT ポリシーも張れない）。

**対応:** 移行を `postgres`（BYPASSRLS 保有ロール）で流し、トリガー関数の所有者もそれに揃える。CI/自動デプロイで所有者が変わらないことを明記。マイグレーションに検証クエリを入れておくと安全。

---

## 🟡 Medium

- **M-1. DB レベルの長さ CHECK が無い。** §8.9 の上限は Zod（アプリ層）のみ。service role 経由や将来の別クライアントを考えると防御が一段。主要 text 列に `check (char_length(col) <= N)` を付与（`title<=60`, `body<=500` 等）。多層防御。
- **M-2. security definer 関数の search_path 固定漏れ。** C-3/C-4 で definer 化する関数は必ず `set search_path = public` を付ける（search_path ハイジャック対策）。`handle_new_user` は既に対応済み。
- **M-3. post-images が非公開バケットで一覧のたびに署名URL発行。** §7.7。一覧 N 件×画像で署名URL発行コストが嵩む。バッチ発行 or 一覧ではサムネのみ等、性能設計を明記。ブロック除外は posts RLS 側で担保される点も確認。
- **M-4. Storage RLS の UPDATE/DELETE 未定義。** §7.7 の message-images は SELECT/INSERT のみ。上書き・削除の可否と誰が行うかを定義（未定義＝拒否で概ね安全だが、投稿削除時の画像掃除フローを別途）。
- **M-5. `is_blocked` を RLS 内で行ごとに評価する性能。** 一覧の各行で関数呼び出し。`(select auth.uid())` でラップして初期化子扱いにする等の最適化と、`user_blocks` へのインデックス（両方向）を検討。
- **M-6. 退会=論理削除の波及未定義。** §6.8/§8.5 で `is_deleted` を推奨しているが、`profiles` テーブル DDL（§6.3）に **`is_deleted` 列が無い**（ビュー §6.12 は参照している）。列追加と、is_deleted ユーザーの投稿/タスク/レビューの見え方（RLS で除外するか）を定義。
- **M-7. anon（未ログイン）アクセス範囲が未定義。** posts read 等は `auth.uid()` が null でも通る（is_blocked が false）。公開ブラウジングを許すのか、全ページ認証必須なのかを明記し、Realtime publication の anon 露出も確認。

---

## 🟢 Low / 補足

- **L-1. admin.ts のスニペット（§7.8-2）が難読。** URL 引数側で throw する三項が意図不明瞭。可読性のため URL/KEY を素直に検証する形へ。`import "server-only"` 方針自体は◎。
- **L-2. signup メタデータ `nickname` の検証。** `handle_new_user` は `raw_user_meta_data->>'nickname'` をそのまま採用。長さ・内容の検証が無い（React は自動エスケープするが、上限は掛けたい）。
- **L-3. reports の target 整合性。** `target_id`/`target_uid` と `target_type` の対応（post なら posts に存在 等）は検証されない。運営閲覧時に dangling を許容するか明記。
- **L-4. storage_path の規約統一。** `post_images.storage_path='post-images/{post_id}/{file}'` はバケット名を含むが、`storage.foldername(name)` はバケット名を含まない object name を返す。message-images の RLS（`foldername(name)[1]=task_id`）と規約が食い違わないよう、保存する `storage_path` にバケット名を含めるか否かを統一。
- **L-5. reviews の被評価者が実際に当事者かのチェックは有（◎）** だが、`reviewee_id` を「相手」に固定する形にすると事故が減る（現状は当事者いずれかを許容し `<> auth.uid()` で担保。可）。

---

## 反映優先順位（推奨）

1. **C-1 / C-2 / C-3 / C-4**（脆弱性・機能停止・権限昇格）— 実装着手前に確定。
2. **C-5 / H-1**（表示破綻・全拒否）— スキーマ確定と同時に。
3. **H-2 〜 H-5** — RLS/トリガー実装時に。
4. Medium / Low — 実装・レビュー時に順次。

全体として「RLS を主、service role を例外」という骨格は正しく、上記は主に **denormalize 列の未検証・行RLSで列を守れない・security definer の付け忘れ** という3類型に集約されます。ここを押さえれば MVP の安全性は大きく向上します。
