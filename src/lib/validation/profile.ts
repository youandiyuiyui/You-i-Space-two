import { z } from "zod";

export const profileSchema = z.object({
  nickname: z
    .string()
    .trim()
    .min(1, "ニックネームを入力してください")
    .max(40, "40文字以内で入力してください"),
  bio: z.string().trim().max(200, "200文字以内で入力してください").optional(),
  phone: z
    .string()
    .trim()
    .max(20, "20文字以内で入力してください")
    .optional(),
});

export type ProfileInput = z.infer<typeof profileSchema>;
