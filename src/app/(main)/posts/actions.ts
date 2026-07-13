"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { postSchema } from "@/lib/validation/post";
import { isCategorySlug } from "@/lib/format";

export type PostFormState = { error?: string };

const CATEGORY_ID_BY_SLUG: Record<string, number> = {
  elder: 1,
  parent: 2,
  young: 3,
  daily: 4,
  shopping: 5,
  medical: 6,
  moving: 7,
  house: 8,
};

export async function createPostAction(
  _prev: PostFormState,
  formData: FormData,
): Promise<PostFormState> {
  const categories = formData.getAll("categories").map(String).filter(isCategorySlug);
  const parsed = postSchema.safeParse({
    type: formData.get("type"),
    title: formData.get("title"),
    prefecture: formData.get("prefecture") || undefined,
    city: formData.get("city") || undefined,
    detail: formData.get("detail") || undefined,
    categories,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "入力を確認してください" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "ログインが必要です" };

  const { data: post, error } = await supabase
    .from("posts")
    .insert({
      author_id: user.id,
      type: parsed.data.type,
      title: parsed.data.title,
      prefecture: parsed.data.prefecture || null,
      city: parsed.data.city || null,
      detail: parsed.data.detail || null,
    })
    .select("id")
    .single();

  if (error || !post) {
    return { error: "投稿の作成に失敗しました" };
  }

  const catRows = parsed.data.categories.map((slug) => ({
    post_id: post.id,
    category_id: CATEGORY_ID_BY_SLUG[slug]!,
  }));
  const { error: catErr } = await supabase.from("post_categories").insert(catRows);
  if (catErr) {
    return { error: "カテゴリの保存に失敗しました" };
  }

  revalidatePath("/");
  redirect(`/posts/${post.id}`);
}

/**
 * 投稿へのアプライ（=タスク生成）。既にアプライ済みなら既存タスクへ。
 */
export async function applyToPostAction(postId: string): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: post } = await supabase
    .from("posts")
    .select("id, author_id, type, status")
    .eq("id", postId)
    .single();
  if (!post) redirect(`/posts/${postId}?error=notfound`);
  if (post.author_id === user.id) redirect(`/posts/${postId}?error=self`);
  if (post.status !== "open") redirect(`/posts/${postId}?error=closed`);

  // 既存タスク（二重アプライ）があればそれへ。
  const { data: existing } = await supabase
    .from("tasks")
    .select("id")
    .eq("post_id", postId)
    .eq("applicant_id", user.id)
    .maybeSingle();
  if (existing) redirect(`/tasks/${existing.id}`);

  const { data: task, error } = await supabase
    .from("tasks")
    .insert({
      post_id: post.id,
      poster_id: post.author_id,
      applicant_id: user.id,
      poster_side: post.type,
    })
    .select("id")
    .single();

  if (error || !task) redirect(`/posts/${postId}?error=apply`);
  redirect(`/tasks/${task.id}`);
}

export async function deletePostAction(postId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from("posts").delete().eq("id", postId);
  revalidatePath("/");
  redirect("/");
}
