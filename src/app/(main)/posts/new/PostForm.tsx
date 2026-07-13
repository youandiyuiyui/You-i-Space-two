"use client";

import { useActionState, useState } from "react";
import { createPostAction, type PostFormState } from "../actions";
import { PREFECTURES, CATEGORY_SLUGS } from "@/lib/validation/common";
import { categoryLabel } from "@/lib/format";

const initial: PostFormState = {};

export function PostForm() {
  const [state, formAction, pending] = useActionState(createPostAction, initial);
  const [type, setType] = useState<"support" | "receive">("support");
  const [selected, setSelected] = useState<string[]>([]);

  const toggle = (slug: string) =>
    setSelected((cur) =>
      cur.includes(slug) ? cur.filter((s) => s !== slug) : [...cur, slug],
    );

  return (
    <form action={formAction} className="post-screen">
      {state.error && <div className="form-alert">{state.error}</div>}

      <input type="hidden" name="type" value={type} />
      <div className="post-toggle">
        <button
          type="button"
          className={`pt-btn${type === "support" ? " on" : ""}`}
          onClick={() => setType("support")}
        >
          支援します
        </button>
        <button
          type="button"
          className={`pt-btn${type === "receive" ? " on" : ""}`}
          onClick={() => setType("receive")}
        >
          支援を求む
        </button>
      </div>

      <div className="post-field">
        <label className="post-label" htmlFor="title">
          タイトル
        </label>
        <input
          id="title"
          name="title"
          className="post-input"
          maxLength={60}
          placeholder="例：週1回の買い物をお手伝いします"
          required
        />
      </div>

      <div className="post-field">
        <label className="post-label">カテゴリ（複数選択可）</label>
        <div className="cat-pick cat-pick-3">
          {CATEGORY_SLUGS.map((slug) => (
            <button
              type="button"
              key={slug}
              className={`cat-opt${selected.includes(slug) ? " on" : ""}`}
              onClick={() => toggle(slug)}
            >
              {categoryLabel(slug)}
            </button>
          ))}
        </div>
        {selected.map((slug) => (
          <input key={slug} type="hidden" name="categories" value={slug} />
        ))}
      </div>

      <div className="post-field">
        <label className="post-label" htmlFor="prefecture">
          都道府県
        </label>
        <select id="prefecture" name="prefecture" className="post-input">
          <option value="">選択してください</option>
          {PREFECTURES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      <div className="post-field">
        <label className="post-label" htmlFor="city">
          市区町村
        </label>
        <input
          id="city"
          name="city"
          className="post-input"
          maxLength={40}
          placeholder="例：高槻市"
        />
      </div>

      <div className="post-field">
        <label className="post-label" htmlFor="detail">
          詳細
        </label>
        <textarea
          id="detail"
          name="detail"
          className="post-textarea"
          maxLength={800}
          placeholder="どんな支援か、条件や希望などを記入してください。"
        />
      </div>

      <button className="btn-primary" type="submit" disabled={pending}>
        {pending ? "投稿中…" : "投稿する"}
      </button>
    </form>
  );
}
