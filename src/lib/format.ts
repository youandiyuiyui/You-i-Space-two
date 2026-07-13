import { CATEGORY_SLUGS, type CategorySlug } from "./validation/common";

const CATEGORY_LABELS: Record<CategorySlug, string> = {
  elder: "老老介護",
  parent: "ひとり親",
  young: "ヤングケアラー",
  daily: "日常支援",
  shopping: "買い物代行",
  medical: "通院付き添い",
  moving: "移動支援",
  house: "家事補助",
};

const CATEGORY_TAG_CLASS: Record<CategorySlug, string> = {
  elder: "elder",
  parent: "parent",
  young: "young",
  daily: "skill",
  shopping: "skill",
  medical: "skill",
  moving: "skill",
  house: "skill",
};

export function categoryLabel(slug: string): string {
  return (CATEGORY_LABELS as Record<string, string>)[slug] ?? slug;
}

export function categoryTagClass(slug: string): string {
  return (CATEGORY_TAG_CLASS as Record<string, string>)[slug] ?? "skill";
}

export function isCategorySlug(v: string): v is CategorySlug {
  return (CATEGORY_SLUGS as readonly string[]).includes(v);
}

/** 頭文字（アバター用）。 */
export function initial(name: string | null | undefined): string {
  if (!name) return "?";
  return name.trim().charAt(0) || "?";
}

/** 相対時刻（例: 3分前 / 2時間前 / 5日前）。 */
export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const sec = Math.max(0, Math.floor((now - then) / 1000));
  if (sec < 60) return "たった今";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}分前`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}時間前`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day}日前`;
  const month = Math.floor(day / 30);
  if (month < 12) return `${month}ヶ月前`;
  return `${Math.floor(month / 12)}年前`;
}

/** 時刻（HH:MM）。 */
export function clockTime(iso: string): string {
  const d = new Date(iso);
  return `${d.getHours().toString().padStart(2, "0")}:${d
    .getMinutes()
    .toString()
    .padStart(2, "0")}`;
}
