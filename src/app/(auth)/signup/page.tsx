import Link from "next/link";
import { Icon } from "@/components/Icon";
import { SignupForm } from "./SignupForm";

export default function SignupPage() {
  return (
    <div className="screen active no-nav">
      <div className="onb-screen">
        <Link className="onb-back" href="/login">
          <Icon name="back" /> 戻る
        </Link>
        <div className="onb-step">アカウント登録</div>
        <h1 className="onb-h">
          アカウント情報を
          <br />
          入力してください
        </h1>
        <p className="onb-sub">ご登録のメールに確認用リンクをお送りします。</p>
        <SignupForm />
      </div>
    </div>
  );
}
