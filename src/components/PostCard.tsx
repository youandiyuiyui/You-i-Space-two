import Link from "next/link";
import { Icon } from "./Icon";
import { categoryTagClass, initial } from "@/lib/format";
import type { FeedPost } from "@/lib/db/posts";

export function PostCard({ post }: { post: FeedPost }) {
  const name = post.author?.nickname ?? "退会したユーザー";
  const typeLabel = post.type === "support" ? "支援します" : "支援を求む";
  const typeClass = post.type === "support" ? "young" : "parent";

  return (
    <Link href={`/posts/${post.id}`} className="prov-card block-link">
      <div className="avatar md">
        {initial(name)}
        {post.author?.is_verified && (
          <span className="v">
            <Icon name="check" style={{ fontSize: "0.6rem" }} />
          </span>
        )}
      </div>
      <div className="prov-body">
        <div className="prov-row1">
          <div className="prov-name">{name}</div>
          <span className={`prov-tag ${typeClass}`}>{typeLabel}</span>
        </div>
        <div style={{ fontWeight: 500, fontSize: "0.9rem", marginBottom: 6 }}>
          {post.title}
        </div>
        <div className="prov-tags">
          {post.categories.map((c) => (
            <span key={c.slug} className={`prov-tag ${categoryTagClass(c.slug)}`}>
              {c.label}
            </span>
          ))}
        </div>
        <div className="prov-stats">
          {post.rating.count > 0 && (
            <span className="prov-rating">
              <Icon name="star" fill />
              {post.rating.avg?.toFixed(1)}
              <small>({post.rating.count}件)</small>
            </span>
          )}
          {(post.prefecture || post.city) && (
            <span className="prov-loc">
              <Icon name="location" />
              {[post.prefecture, post.city].filter(Boolean).join(" ")}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
