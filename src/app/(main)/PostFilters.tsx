"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { PREFECTURES, CATEGORY_SLUGS } from "@/lib/validation/common";
import { categoryLabel } from "@/lib/format";

type Props = {
  type?: string;
  prefecture?: string;
  category?: string;
};

const TYPE_TABS = [
  { value: "", label: "すべて" },
  { value: "support", label: "支援します" },
  { value: "receive", label: "支援を求む" },
];

export function PostFilters({ type, prefecture, category }: Props) {
  const router = useRouter();

  const navigate = useCallback(
    (next: Props) => {
      const params = new URLSearchParams();
      const t = next.type ?? type;
      const p = next.prefecture ?? prefecture;
      const c = next.category ?? category;
      if (t) params.set("type", t);
      if (p) params.set("prefecture", p);
      if (c) params.set("category", c);
      const qs = params.toString();
      router.push(qs ? `/?${qs}` : "/");
    },
    [router, type, prefecture, category],
  );

  return (
    <div className="prov-filters">
      <div className="main-tabs" style={{ padding: "0 0 12px", position: "static" }}>
        {TYPE_TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            className={`main-tab${(type ?? "") === t.value ? " on" : ""}`}
            onClick={() => navigate({ type: t.value })}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="filter-section">
        <div className="filter-section-label">地域で絞り込み</div>
        <div className="filter-row">
          <select
            className="input"
            value={prefecture ?? ""}
            onChange={(e) => navigate({ prefecture: e.target.value })}
            style={{ padding: "11px 13px" }}
          >
            <option value="">すべての地域（全国）</option>
            {PREFECTURES.map((pref) => (
              <option key={pref} value={pref}>
                {pref}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="filter-section">
        <div className="filter-section-label">カテゴリ</div>
        <div className="filter-row">
          <button
            type="button"
            className={`filter-chip${!category ? " on" : ""}`}
            onClick={() => navigate({ category: "" })}
          >
            すべて
          </button>
          {CATEGORY_SLUGS.map((slug) => (
            <button
              key={slug}
              type="button"
              className={`filter-chip${category === slug ? " on" : ""}`}
              onClick={() => navigate({ category: slug })}
            >
              {categoryLabel(slug)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
