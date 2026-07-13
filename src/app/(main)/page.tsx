import { createClient } from "@/lib/supabase/server";
import { getFeed } from "@/lib/db/posts";
import { AppHeader } from "@/components/AppHeader";
import { PostCard } from "@/components/PostCard";
import { PostFilters } from "./PostFilters";
import type { PostType } from "@/lib/supabase/types";

function asType(v: string | undefined): PostType | undefined {
  return v === "support" || v === "receive" ? v : undefined;
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; prefecture?: string; category?: string }>;
}) {
  const sp = await searchParams;
  const type = asType(sp.type);
  const filters = {
    type,
    prefecture: sp.prefecture || undefined,
    category: sp.category || undefined,
  };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: me } = await supabase
    .from("profiles")
    .select("nickname")
    .eq("id", user!.id)
    .single();

  const posts = await getFeed(filters);

  return (
    <div className="screen active home-screen">
      <AppHeader />

      <div className="main-hero">
        <div className="main-hero-row">
          <div>
            <div className="main-hero-greet">こんにちは</div>
            <div className="main-hero-name">{me?.nickname ?? "利用者"} さん</div>
          </div>
        </div>
      </div>

      <PostFilters
        type={sp.type}
        prefecture={sp.prefecture}
        category={sp.category}
      />

      <div className="prov-group-h">
        <span className="online-dot-h" style={{ background: "var(--lav2)" }} />
        みんなの投稿
        <span className="prov-count">{posts.length}</span>
      </div>

      {posts.length === 0 ? (
        <div className="empty-state">
          条件に合う投稿がまだありません。
          <br />
          右下の＋から最初の投稿をしてみましょう。
        </div>
      ) : (
        <div className="prov-list">
          {posts.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
        </div>
      )}
    </div>
  );
}
