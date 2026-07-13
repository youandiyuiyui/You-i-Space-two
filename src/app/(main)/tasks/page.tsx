import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/AppHeader";
import { initial, timeAgo } from "@/lib/format";

export default async function TasksPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const myId = user!.id;

  const { data: tasks } = await supabase
    .from("tasks")
    .select("id, post_id, poster_id, applicant_id, status, created_at")
    .order("created_at", { ascending: false });

  const list = tasks ?? [];

  if (list.length === 0) {
    return (
      <div className="screen active msg-screen">
        <AppHeader />
        <h1 style={{ fontFamily: "'Noto Serif JP',serif", fontSize: "1.1rem", margin: "6px 0 14px" }}>
          メッセージ
        </h1>
        <div className="empty-state">
          まだメッセージはありません。
          <br />
          気になる投稿にアプライすると、ここにやり取りが表示されます。
        </div>
      </div>
    );
  }

  const otherIds = [
    ...new Set(list.map((t) => (t.poster_id === myId ? t.applicant_id : t.poster_id))),
  ];
  const postIds = [...new Set(list.map((t) => t.post_id))];

  const [{ data: others }, { data: posts }, { data: msgs }] = await Promise.all([
    supabase.from("public_profiles").select("id, nickname, is_verified").in("id", otherIds),
    supabase.from("posts").select("id, title").in("id", postIds),
    supabase
      .from("messages")
      .select("task_id, body, created_at")
      .in("task_id", list.map((t) => t.id))
      .order("created_at", { ascending: false }),
  ]);

  const otherById = new Map((others ?? []).map((o) => [o.id, o]));
  const titleById = new Map((posts ?? []).map((p) => [p.id, p.title]));
  const lastByTask = new Map<string, { body: string | null; created_at: string }>();
  for (const m of msgs ?? []) {
    if (!lastByTask.has(m.task_id)) lastByTask.set(m.task_id, m);
  }

  return (
    <div className="screen active msg-screen">
      <AppHeader />
      <h1 style={{ fontFamily: "'Noto Serif JP',serif", fontSize: "1.1rem", margin: "6px 0 14px" }}>
        メッセージ
      </h1>
      <div className="msg-list">
        {list.map((t) => {
          const other = otherById.get(t.poster_id === myId ? t.applicant_id : t.poster_id);
          const last = lastByTask.get(t.id);
          const name = other?.nickname ?? "退会したユーザー";
          return (
            <Link key={t.id} href={`/tasks/${t.id}`} className="msg-item">
              <div className="avatar md">{initial(name)}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="msg-row1">
                  <div className="msg-name">
                    {name}
                    {t.status === "completed" && (
                      <span className="prov-tag young" style={{ marginLeft: 6 }}>
                        完了
                      </span>
                    )}
                    {t.status === "cancelled" && (
                      <span className="prov-tag" style={{ marginLeft: 6 }}>
                        取消
                      </span>
                    )}
                  </div>
                  <div className="msg-time">
                    {last ? timeAgo(last.created_at) : timeAgo(t.created_at)}
                  </div>
                </div>
                <div className="msg-preview">
                  {last?.body ?? titleById.get(t.post_id) ?? "（メッセージはまだありません）"}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
