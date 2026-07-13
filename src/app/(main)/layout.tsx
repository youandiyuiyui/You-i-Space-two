import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "@/components/BottomNav";

/**
 * 認証必須エリアの共通レイアウト。未ログインは /login へ。
 * 下部ナビを常設（チャット詳細では BottomNav 側で自動的に非表示）。
 */
export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <>
      {children}
      <BottomNav />
    </>
  );
}
