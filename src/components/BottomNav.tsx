"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";

const ITEMS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "ホーム", icon: "home" },
  { href: "/tasks", label: "メッセージ", icon: "chat" },
];
const RIGHT: { href: string; label: string; icon: IconName }[] = [
  { href: "/profile", label: "マイページ", icon: "user" },
  { href: "/settings", label: "設定", icon: "settings" },
];

export function BottomNav() {
  const pathname = usePathname();
  // チャット詳細（/tasks/{id}）は全画面・入力バー固定のため下部ナビを隠す。
  if (/^\/tasks\/[^/]+$/.test(pathname)) return null;

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <nav className="bottom-nav">
      {ITEMS.map((it) => (
        <Link
          key={it.href}
          href={it.href}
          className={`nav-item${isActive(it.href) ? " active" : ""}`}
        >
          <Icon name={it.icon} className="ni-icon" />
          {it.label}
        </Link>
      ))}
      <Link href="/posts/new" className="nav-fab" aria-label="新規投稿">
        <Icon name="plus" />
      </Link>
      {RIGHT.map((it) => (
        <Link
          key={it.href}
          href={it.href}
          className={`nav-item${isActive(it.href) ? " active" : ""}`}
        >
          <Icon name={it.icon} className="ni-icon" />
          {it.label}
        </Link>
      ))}
    </nav>
  );
}
