import { createClient } from "@/lib/supabase/server";
import type { PostType, PublicProfileRow } from "@/lib/supabase/types";

export type FeedFilters = {
  type?: PostType;
  prefecture?: string;
  category?: string;
};

export type FeedPost = {
  id: string;
  type: PostType;
  title: string;
  prefecture: string | null;
  city: string | null;
  detail: string | null;
  created_at: string;
  author_id: string;
  categories: { slug: string; label: string }[];
  author: Pick<PublicProfileRow, "id" | "nickname" | "is_verified" | "avatar_url"> | null;
  rating: { avg: number | null; count: number };
};

const PAGE = 40;

/**
 * 新着順の投稿フィード（絞り込み対応）。ブロック相手は posts RLS が自動除外。
 */
export async function getFeed(filters: FeedFilters): Promise<FeedPost[]> {
  const supabase = await createClient();

  let query = supabase
    .from("posts")
    .select("id, type, title, prefecture, city, detail, created_at, author_id")
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(PAGE);

  if (filters.type) query = query.eq("type", filters.type);
  if (filters.prefecture) query = query.eq("prefecture", filters.prefecture);

  const { data: posts, error } = await query;
  if (error || !posts) return [];

  let filtered = posts;

  // カテゴリ絞り込み（post_categories を JOIN）
  const postIds = filtered.map((p) => p.id);
  if (postIds.length === 0) return [];

  const { data: pcs } = await supabase
    .from("post_categories")
    .select("post_id, categories(slug, label)")
    .in("post_id", postIds);

  const catByPost = new Map<string, { slug: string; label: string }[]>();
  for (const row of pcs ?? []) {
    const cat = row.categories as unknown as { slug: string; label: string } | null;
    if (!cat) continue;
    const list = catByPost.get(row.post_id) ?? [];
    list.push(cat);
    catByPost.set(row.post_id, list);
  }

  if (filters.category) {
    filtered = filtered.filter((p) =>
      (catByPost.get(p.id) ?? []).some((c) => c.slug === filters.category),
    );
  }
  if (filtered.length === 0) return [];

  // 著者の公開プロフィール
  const authorIds = [...new Set(filtered.map((p) => p.author_id))];
  const { data: authors } = await supabase
    .from("public_profiles")
    .select("id, nickname, is_verified, avatar_url")
    .in("id", authorIds);
  const authorById = new Map((authors ?? []).map((a) => [a.id, a]));

  // 評価集計
  const { data: stats } = await supabase
    .from("profile_stats")
    .select("profile_id, avg_stars, review_count")
    .in("profile_id", authorIds);
  const statById = new Map((stats ?? []).map((s) => [s.profile_id, s]));

  return filtered.map((p) => {
    const stat = statById.get(p.author_id);
    return {
      ...p,
      categories: catByPost.get(p.id) ?? [],
      author: authorById.get(p.author_id) ?? null,
      rating: {
        avg: stat?.avg_stars ?? null,
        count: stat?.review_count ?? 0,
      },
    };
  });
}
