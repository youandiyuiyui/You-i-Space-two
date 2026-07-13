import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./types";

/**
 * ブラウザ用 Supabase クライアント（anon key のみ）。
 * Client Component から利用。RLS はユーザーセッションで評価される。
 */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
