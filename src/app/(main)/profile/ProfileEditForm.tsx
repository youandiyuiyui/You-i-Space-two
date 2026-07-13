"use client";

import { useActionState } from "react";
import { updateProfileAction, type ProfileState } from "./actions";

const initial: ProfileState = {};

export function ProfileEditForm({
  initialNickname,
  initialBio,
  initialPhone,
}: {
  initialNickname: string;
  initialBio: string;
  initialPhone: string;
}) {
  const [state, formAction, pending] = useActionState(updateProfileAction, initial);

  return (
    <form action={formAction} className="post-screen">
      <h2 style={{ fontFamily: "'Noto Serif JP',serif", fontSize: "0.96rem", marginBottom: 14 }}>
        プロフィール編集
      </h2>
      {state.error && <div className="form-alert">{state.error}</div>}
      {state.notice && <div className="form-notice">{state.notice}</div>}

      <div className="post-field">
        <label className="post-label" htmlFor="nickname">
          ニックネーム（公開）
        </label>
        <input
          id="nickname"
          name="nickname"
          className="post-input"
          maxLength={40}
          defaultValue={initialNickname}
          required
        />
      </div>

      <div className="post-field">
        <label className="post-label" htmlFor="bio">
          自己紹介（公開）
        </label>
        <textarea
          id="bio"
          name="bio"
          className="post-textarea"
          maxLength={200}
          defaultValue={initialBio}
          placeholder="活動内容や得意なことなど"
        />
      </div>

      <div className="post-field">
        <label className="post-label" htmlFor="phone">
          電話番号（非公開・本人のみ）
        </label>
        <input
          id="phone"
          name="phone"
          className="post-input"
          maxLength={20}
          defaultValue={initialPhone}
          placeholder="090-0000-0000"
          inputMode="tel"
        />
      </div>

      <button className="btn-primary" type="submit" disabled={pending}>
        {pending ? "保存中…" : "保存する"}
      </button>
    </form>
  );
}
