"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "@/components/Icon";
import { clockTime } from "@/lib/format";
import { completeTaskAction, cancelTaskAction } from "../actions";
import type { MessageRow, TaskStatus } from "@/lib/supabase/types";

type Props = {
  taskId: string;
  myId: string;
  otherName: string;
  postTitle: string;
  initialStatus: TaskStatus;
  initialMessages: MessageRow[];
};

export function ChatRoom({
  taskId,
  myId,
  otherName,
  postTitle,
  initialStatus,
  initialMessages,
}: Props) {
  const supabase = createClient();
  const [messages, setMessages] = useState<MessageRow[]>(initialMessages);
  const [status, setStatus] = useState<TaskStatus>(initialStatus);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [pending, startTransition] = useTransition();
  const threadRef = useRef<HTMLDivElement>(null);

  // 自動スクロール
  useEffect(() => {
    const el = threadRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  // リアルタイム購読（メッセージ追加・タスク状態変化）
  useEffect(() => {
    const channel = supabase
      .channel(`task-${taskId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `task_id=eq.${taskId}` },
        (payload) => {
          const m = payload.new as MessageRow;
          setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]));
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "tasks", filter: `id=eq.${taskId}` },
        (payload) => {
          setStatus((payload.new as { status: TaskStatus }).status);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId]);

  const send = async () => {
    const body = text.trim();
    if (!body || sending || status !== "open") return;
    setSending(true);
    const { data, error } = await supabase
      .from("messages")
      .insert({ task_id: taskId, sender_id: myId, body })
      .select("id, task_id, sender_id, body, created_at, read_at")
      .single();
    setSending(false);
    if (error || !data) return;
    setText("");
    setMessages((cur) => (cur.some((x) => x.id === data.id) ? cur : [...cur, data]));
  };

  const complete = () =>
    startTransition(async () => {
      await completeTaskAction(taskId);
      setStatus("completed");
    });

  const cancel = () =>
    startTransition(async () => {
      await cancelTaskAction(taskId);
      setStatus("cancelled");
    });

  return (
    <div className="screen active no-nav chat-screen">
      <header className="app-header">
        <Link className="app-h-back" href="/tasks">
          <Icon name="back" />
          {otherName}
        </Link>
        <div className="app-h-actions">
          {status === "open" && (
            <>
              <button
                className="btn-primary"
                style={{ width: "auto", padding: "8px 16px" }}
                onClick={complete}
                disabled={pending}
              >
                完了
              </button>
              <button
                className="icon-btn"
                aria-label="通報"
                onClick={() => alert("通報機能は次のリリースで対応予定です。")}
              >
                <Icon name="alert" />
              </button>
            </>
          )}
        </div>
      </header>

      <div className="chat-thread" ref={threadRef}>
        <div className="chat-meta">
          {postTitle && <>「{postTitle}」についてのやり取り</>}
        </div>

        {status === "completed" && (
          <div className="form-notice" style={{ textAlign: "center" }}>
            このタスクは完了しました。相互評価が可能です（評価機能は次のリリース）。
          </div>
        )}
        {status === "cancelled" && (
          <div className="form-alert" style={{ textAlign: "center" }}>
            このタスクは取り消されました。
          </div>
        )}

        {messages.map((m) => {
          const mine = m.sender_id === myId;
          return (
            <div key={m.id} className={`bubble-wrap${mine ? " me" : ""}`}>
              <div>
                <div className="bubble">{m.body}</div>
                <div className="bubble-time">{clockTime(m.created_at)}</div>
              </div>
            </div>
          );
        })}
      </div>

      {status === "open" ? (
        <div className="chat-input">
          <input
            className="chat-input-field"
            placeholder="メッセージを入力"
            value={text}
            maxLength={500}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <button className="chat-send" onClick={() => void send()} disabled={sending} aria-label="送信">
            <Icon name="send" />
          </button>
          <button
            className="btn-link"
            style={{ whiteSpace: "nowrap" }}
            onClick={cancel}
            disabled={pending}
          >
            取消
          </button>
        </div>
      ) : (
        <div className="chat-input">
          <div style={{ flex: 1, textAlign: "center", color: "var(--tl)", fontSize: "0.8rem" }}>
            このタスクは終了しています
          </div>
        </div>
      )}
    </div>
  );
}
