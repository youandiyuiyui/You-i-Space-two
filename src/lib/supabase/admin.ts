import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

/**
 * 管理用 Supabase クライアント（service role・RLS バイパス）。§7.8。
 * - server-only により Client Component からの import はビルドで失敗する。
 * - 呼び出し前に必ずサーバー側で認可チェック（運営ロール等）を行うこと。
 * - MVP の唯一の用途: 通報閲覧・本人確認承認・退会時の auth.users 削除。
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  throw new Error("Supabase admin client requires URL and SERVICE_ROLE_KEY");
}

export const supabaseAdmin = createSupabaseClient<Database>(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
