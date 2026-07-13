import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/AppHeader";
import { Icon } from "@/components/Icon";
import { logoutAction } from "@/app/(auth)/actions";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="screen active set-screen">
      <AppHeader />
      <h1 style={{ fontFamily: "'Noto Serif JP',serif", fontSize: "1.1rem", margin: "6px 0 14px" }}>
        設定
      </h1>

      <div className="set-section-h">アカウント</div>
      <div className="set-section">
        <div className="set-item">
          <div className="set-icon">
            <Icon name="mail" />
          </div>
          <div className="set-label">{user?.email}</div>
        </div>
      </div>

      <div className="set-section-h">サポート</div>
      <div className="set-section">
        <div className="set-item">
          <div className="set-icon">
            <Icon name="shield" />
          </div>
          <div className="set-label">安全ガイド</div>
          <Icon name="chevron-r" className="set-arrow" />
        </div>
        <div className="set-item">
          <div className="set-icon">
            <Icon name="help" />
          </div>
          <div className="set-label">ヘルプ</div>
          <Icon name="chevron-r" className="set-arrow" />
        </div>
      </div>

      <div style={{ padding: "18px 0" }}>
        <form action={logoutAction}>
          <button className="btn-secondary" type="submit">
            ログアウト
          </button>
        </form>
      </div>
    </div>
  );
}
