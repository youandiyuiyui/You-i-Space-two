import Link from "next/link";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const { redirect } = await searchParams;

  return (
    <div className="screen active no-nav">
      <div className="login-screen">
        <div className="login-orbs">
          <div className="lorb lorb1" />
          <div className="lorb lorb2" />
          <div className="lorb lorb3" />
        </div>
        <div className="login-inner">
          <div className="login-brand">You&amp;i Space</div>
          <div className="login-tag">SUPPORT EACH OTHER</div>
          <div className="login-card">
            <div className="login-h">おかえりなさい</div>
            <div className="login-sub">支援の輪を、つづけましょう。</div>
            <LoginForm redirect={redirect} />
            <div style={{ textAlign: "center", marginTop: 18 }}>
              <Link className="btn-link" href="/signup">
                新規会員登録はこちら
              </Link>
            </div>
          </div>
          <div
            style={{
              textAlign: "center",
              marginTop: 16,
              fontSize: "0.68rem",
              color: "var(--tl)",
              lineHeight: 1.8,
            }}
          >
            本サービスは、同意を得た限定参加者による実証運用中です。
          </div>
        </div>
      </div>
    </div>
  );
}
