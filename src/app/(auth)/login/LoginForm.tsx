"use client";

import { useActionState } from "react";
import { loginAction, type AuthState } from "../actions";

const initial: AuthState = {};

export function LoginForm({ redirect }: { redirect?: string }) {
  const [state, formAction, pending] = useActionState(loginAction, initial);

  return (
    <form action={formAction}>
      {state.error && <div className="form-alert">{state.error}</div>}
      {redirect && <input type="hidden" name="redirect" value={redirect} />}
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
          autoComplete="username"
          required
        />
      </div>
      <div className="input-group">
        <label className="input-label" htmlFor="password">
          パスワード
        </label>
        <input
          id="password"
          name="password"
          type="password"
          className="input"
          placeholder="パスワード"
          autoComplete="current-password"
          required
        />
      </div>
      <button className="btn-primary" type="submit" disabled={pending}>
        {pending ? "ログイン中…" : "ログイン"}
      </button>
    </form>
  );
}
