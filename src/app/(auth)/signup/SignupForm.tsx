"use client";

import { useActionState } from "react";
import { signupAction, type AuthState } from "../actions";

const initial: AuthState = {};

export function SignupForm() {
  const [state, formAction, pending] = useActionState(signupAction, initial);

  if (state.notice) {
    return <div className="form-notice">{state.notice}</div>;
  }

  return (
    <form action={formAction}>
      {state.error && <div className="form-alert">{state.error}</div>}
      <div className="input-group">
        <label className="input-label" htmlFor="nickname">
          お名前（ニックネーム）
        </label>
        <input
          id="nickname"
          name="nickname"
          type="text"
          className="input"
          maxLength={40}
          placeholder="例：田中 太郎"
          autoComplete="name"
          required
        />
      </div>
      <div className="input-group">
        <label className="input-label" htmlFor="email">
          メールアドレス
        </label>
        <input
          id="email"
          name="email"
          type="email"
          className="input"
          placeholder="example@email.com"
          autoComplete="email"
          required
        />
      </div>
      <div className="input-group">
        <label className="input-label" htmlFor="password">
          パスワード{" "}
          <span style={{ fontWeight: 400, color: "var(--tl)", fontSize: "0.7rem" }}>
            （8文字以上）
          </span>
        </label>
        <input
          id="password"
          name="password"
          type="password"
          className="input"
          placeholder="••••••••"
          autoComplete="new-password"
          required
        />
      </div>
      <div className="input-group">
        <label className="input-label" htmlFor="passwordConfirm">
          パスワード（確認）
        </label>
        <input
          id="passwordConfirm"
          name="passwordConfirm"
          type="password"
          className="input"
          placeholder="同じパスワードを入力"
          autoComplete="new-password"
          required
        />
      </div>
      <button className="btn-primary" type="submit" disabled={pending}>
        {pending ? "登録中…" : "登録を完了する"}
      </button>
    </form>
  );
}
