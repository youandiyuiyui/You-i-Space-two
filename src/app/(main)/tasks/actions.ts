"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function completeTaskAction(taskId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.rpc("complete_task", { p_task_id: taskId });
  revalidatePath(`/tasks/${taskId}`);
}

export async function cancelTaskAction(taskId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.rpc("cancel_task", { p_task_id: taskId });
  revalidatePath(`/tasks/${taskId}`);
}
