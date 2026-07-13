"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { profileSchema } from "@/lib/validation/profile";

export type ProfileState = { error?: string; notice?: string };

export async function updateProfileAction(
  _prev: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const parsed = profileSchema.safeParse({
    nickname: formData.get("nickname"),
    bio: formData.get("bio") || undefined,
    phone: formData.get("phone") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "入力を確認してください" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "ログインが必要です" };

  const { error } = await supabase
    .from("profiles")
    .update({
      nickname: parsed.data.nickname,
      bio: parsed.data.bio || null,
      phone: parsed.data.phone || null,
    })
    .eq("id", user.id);
  if (error) return { error: "更新に失敗しました" };

  revalidatePath("/profile");
  return { notice: "プロフィールを更新しました。" };
}

/** 本人確認の申請フラグを立てる（承認は運営が service role で実施）。 */
export async function requestVerifyAction(): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("profiles").update({ verify_requested: true }).eq("id", user.id);
  revalidatePath("/profile");
}
