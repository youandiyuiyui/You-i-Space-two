# You&i Space

支援したい人と助けを求める人をつなぐ、地域の相互扶助プラットフォーム（MVP）。
要件定義は [`docs/plan.md`](docs/plan.md)、UIデザインは [`docs/reference/design/`](docs/reference/design/README.md) を参照。

## 技術スタック
- Next.js 15（App Router）/ TypeScript（strict）
- Supabase（PostgreSQL / Auth / Realtime / Storage）
- `@supabase/ssr`（Cookieセッション）/ Zod（検証）
- 素のグローバルCSS（`src/app/styles/` = デザイン参照の複製）

## セットアップ

### 1. 依存インストール
```bash
npm install
```

### 2. 環境変数
`.env.example` を `.env.local` にコピーし、Supabase プロジェクトの値を設定。
```bash
cp .env.example .env.local
```
| 変数 | 用途 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | クライアント/サーバー共通 |
| `SUPABASE_SERVICE_ROLE_KEY` | サーバー専用（§7.8。MVPでは通報閲覧・本人確認承認・退会時の auth 削除のみ） |
| `NEXT_PUBLIC_SITE_URL` | メール確認リンクのリダイレクト先 |

### 3. データベース（マイグレーション適用）
`supabase/migrations/` に DDL・RLS・関数・トリガー・Storage・Realtime を用意済み。
Supabase CLI でリモートに適用：
```bash
supabase link --project-ref <your-ref>
supabase db push
```
> 移行は BYPASSRLS ロール（`postgres`）で流すこと（§H-5）。`force row level security` 下で
> `security definer` 関数の所有者が BYPASSRLS を持つ必要があるため。

適用される内容（feedback1 §13 反映済み）:
- 全テーブル + インデックス + 長さCHECK（M-1）
- トリガー: profile自動生成 / email同期(H-4) / 保護列(C-2)
- 関数: `is_blocked`(C-3) / `complete_task`・`cancel_task`(C-4)（すべて definer + search_path固定）
- RLS: 全テーブル enable/force + ポリシー（C-1 タスク突合、H-1 欠落補完、H-2 reviews非公開 ほか）
- ビュー: `public_profiles`・`profile_stats`（C-5 / H-2）
- Storage: 4バケット + object規約 `{scope_id}/{file}`（L-4）
- Realtime publication: messages / community / tasks

### 4. 起動
```bash
npm run dev        # http://localhost:3000
npm run build      # 本番ビルド
npm run typecheck  # 型チェック
```

## 実装状況

### Pass 1（実装済み）
- 認証: メール+パスワードの登録/ログイン/ログアウト/確認メール、保護ルート（middleware）
- 投稿: 一覧（type/都道府県/カテゴリ絞り込み・新着順）、作成（カテゴリ複数）、詳細、削除
- タスク: 投稿へのアプライ（=タスク生成、二重アプライ防止、自己アプライ不可）
- メッセージ: タスク単位の一覧、リアルタイムチャット、完了/取消（RPC）
- プロフィール: 表示・編集（ニックネーム/自己紹介/電話）、本人確認申請、評価集計表示
- 設定: アカウント表示、ログアウト

### Pass 2（未実装・予定）
- 相互評価UI（reviews。テーブル/RLSは実装済み）
- 通報・ブロック、コミュニティ（投稿/いいね/コメント）、退会（論理削除）
- 画像アップロード（投稿写真・メッセージ画像・アバター。Storage/RLSは実装済み）

## ディレクトリ
```
src/
  app/
    (auth)/            # login, signup, 認証 Server Actions
    (main)/            # 保護エリア: home(投稿一覧), posts, tasks, profile, settings
    auth/callback/     # メール確認コールバック
    styles/            # デザインCSS（docs/reference/design の複製）
  components/          # Icon, IconSprite, AppHeader, BottomNav, PostCard
  lib/
    supabase/          # client / server / admin(server-only) / middleware / types
    validation/        # zod schemas
    db/                # クエリ関数
    format.ts
  middleware.ts        # セッション更新 + ルート保護
supabase/migrations/   # DDL + RLS + functions + storage + realtime
```
