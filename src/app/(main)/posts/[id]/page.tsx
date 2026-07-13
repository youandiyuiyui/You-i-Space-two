import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/AppHeader";
import { Icon } from "@/components/Icon";
import { categoryTagClass, initial, timeAgo } from "@/lib/format";
import { applyToPostAction, deletePostAction } from "../actions";

const ERROR_MESSAGES: Record<string, string> = {
  self: "自分の投稿にはアプライできません。",
  closed: "この投稿は募集を終了しています。",
  apply: "アプライに失敗しました。時間をおいて再度お試しください。",
  notfound: "投稿が見つかりませんでした。",
};

export default async function PostDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: post } = await supabase
    .from("posts")
    .select("id, author_id, type, title, prefecture, city, detail, status, created_at")
    .eq("id", id)
    .single();
  if (!post) notFound();

  const [{ data: cats }, { data: author }] = await Promise.all([
    supabase
      .from("post_categories")
      .select("categories(slug, label)")
      .eq("post_id", id),
    supabase
      .from("public_profiles")
      .select("id, nickname, is_verified, avatar_url")
      .eq("id", post.author_id)
      .maybeSingle(),
  ]);

  const categories = (cats ?? [])
    .map((r) => r.categories as unknown as { slug: string; label: string } | null)
    .filter((c): c is { slug: string; label: string } => c !== null);

  const isOwner = user?.id === post.author_id;
  const typeLabel = post.type === "support" ? "支援します" : "支援を求む";
  const applyAction = applyToPostAction.bind(null, post.id);
  const removeAction = deletePostAction.bind(null, post.id);

  return (
    <div className="screen active">
      <AppHeader back="/" title="投稿の詳細" />

      <div style={{ padding: "18px" }}>
        {error && ERROR_MESSAGES[error] && (
          <div className="form-alert">{ERROR_MESSAGES[error]}</div>
        )}

        <div className="comm-post" style={{ marginBottom: 16 }}>
          <div className="comm-post-h">
            <div className="avatar md">
              {initial(author?.nickname)}
              {author?.is_verified && (
                <span className="v">
                  <Icon name="check" style={{ fontSize: "0.6rem" }} />
                </span>
              )}
            </div>
            <div className="cp-meta">
              <div className="cp-name">{author?.nickname ?? "退会したユーザー"}</div>
              <div className="cp-time">{timeAgo(post.created_at)}</div>
            </div>
            <span className={`prov-tag ${post.type === "support" ? "young" : "parent"}`}>
              {typeLabel}
            </span>
          </div>

          <h1 style={{ fontFamily: "'Noto Serif JP',serif", fontSize: "1.1rem", marginBottom: 10 }}>
            {post.title}
          </h1>

          {categories.length > 0 && (
            <div className="prov-tags" style={{ marginBottom: 10 }}>
              {categories.map((c) => (
                <span key={c.slug} className={`prov-tag ${categoryTagClass(c.slug)}`}>
                  {c.label}
                </span>
              ))}
            </div>
          )}

          {(post.prefecture || post.city) && (
            <div className="prov-loc" style={{ marginBottom: 10, fontSize: "0.78rem", color: "var(--tl)" }}>
              <Icon name="location" />
              {[post.prefecture, post.city].filter(Boolean).join(" ")}
            </div>
          )}

          {post.detail && <p className="cp-text">{post.detail}</p>}
        </div>

        {isOwner ? (
          <form action={removeAction}>
            <button className="btn-secondary" type="submit">
              この投稿を削除する
            </button>
          </form>
        ) : post.status === "open" ? (
          <form action={applyAction}>
            <button className="btn-primary" type="submit">
              メッセージを送る（アプライ）
            </button>
          </form>
        ) : (
          <div className="empty-state">この投稿は募集を終了しています。</div>
        )}
      </div>
    </div>
  );
}
