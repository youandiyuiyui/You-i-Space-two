import { z } from "zod";
import { prefectureSchema, CATEGORY_SLUGS } from "./common";

export const postSchema = z.object({
  type: z.enum(["support", "receive"]),
  title: z
    .string()
    .trim()
    .min(1, "タイトルを入力してください")
    .max(60, "60文字以内で入力してください"),
  prefecture: prefectureSchema.optional().or(z.literal("")),
  city: z.string().trim().max(40, "40文字以内で入力してください").optional(),
  detail: z.string().trim().max(800, "800文字以内で入力してください").optional(),
  categories: z
    .array(z.enum(CATEGORY_SLUGS))
    .min(1, "カテゴリを1つ以上選択してください")
    .max(8),
});

export type PostInput = z.infer<typeof postSchema>;

export const messageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "メッセージを入力してください")
    .max(500, "500文字以内で入力してください"),
});

export type MessageInput = z.infer<typeof messageSchema>;
