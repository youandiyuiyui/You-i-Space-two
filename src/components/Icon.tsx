import type { CSSProperties } from "react";

/** アイコン名（icons.svg のシンボルIDから接頭辞を除いたもの）。 */
export type IconName =
  | "home" | "map" | "plus" | "chat" | "user" | "users" | "filter" | "sort"
  | "chevron-d" | "chevron-r" | "medical" | "shopping" | "book" | "car"
  | "house" | "grid" | "bell" | "search" | "settings" | "close" | "back"
  | "check" | "star" | "location" | "target" | "camera" | "id-card" | "edit"
  | "send" | "logout" | "heart" | "comment" | "share" | "gift" | "globe"
  | "shield" | "trophy" | "medal" | "alert" | "bookmark" | "lock" | "mail"
  | "info" | "help";

type Props = {
  name: IconName;
  /** 塗りアイコン（例: 評価★）は fill=true。 */
  fill?: boolean;
  className?: string;
  style?: CSSProperties;
};

/**
 * `<svg class="ic"><use href="#i-xxx"/></svg>` を描画。
 * 着色は currentColor（親の color を継承）。スプライトは IconSprite で1度だけ読み込む。
 */
export function Icon({ name, fill = false, className = "", style }: Props) {
  return (
    <svg className={`ic${fill ? " ic-fill" : ""} ${className}`.trim()} style={style} aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  );
}
