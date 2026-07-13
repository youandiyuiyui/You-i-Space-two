import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ChatRoom } from "./ChatRoom";

export default async function ChatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const myId = user!.id;

  const { data: task } = await supabase
    .from("tasks")
    .select("id, post_id, poster_id, applicant_id, status")
    .eq("id", id)
    .single();
  if (!task) notFound();

  const otherId = task.poster_id === myId ? task.applicant_id : task.poster_id;

  const [{ data: other }, { data: post }, { data: messages }] = await Promise.all([
    supabase
      .from("public_profiles")
      .select("id, nickname, is_verified")
      .eq("id", otherId)
      .maybeSingle(),
    supabase.from("posts").select("id, title").eq("id", task.post_id).maybeSingle(),
    supabase
      .from("messages")
      .select("id, task_id, sender_id, body, created_at, read_at")
      .eq("task_id", id)
      .order("created_at", { ascending: true }),
  ]);

  return (
    <ChatRoom
      taskId={task.id}
      myId={myId}
      otherName={other?.nickname ?? "退会したユーザー"}
      postTitle={post?.title ?? ""}
      initialStatus={task.status}
      initialMessages={messages ?? []}
    />
  );
}
