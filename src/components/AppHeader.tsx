import Link from "next/link";
import { Icon } from "./Icon";

type Props = {
  /** 戻る先。指定するとロゴの代わりに戻るボタン＋タイトルを表示。 */
  back?: string;
  title?: string;
};

export function AppHeader({ back, title }: Props) {
  return (
    <header className="app-header">
      {back ? (
        <Link className="app-h-back" href={back}>
          <Icon name="back" />
          {title ?? "戻る"}
        </Link>
      ) : (
        <div className="app-h-logo">
          <span className="dot" />
          You&amp;i Space
        </div>
      )}
      {!back && (
        <div className="app-h-actions">
          <Link className="icon-btn" href="/profile" aria-label="マイページ">
            <Icon name="user" />
          </Link>
        </div>
      )}
    </header>
  );
}
