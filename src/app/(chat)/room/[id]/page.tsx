"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  limit,
  doc,
  getDoc,
} from "firebase/firestore";
import { getFirebaseFirestore } from "@/lib/firebaseclient";
import { useAuth } from "@/components/AuthProvider";
import { saveUserMessage } from "@/lib/firestore";
import { shouldSummarize } from "@/lib/utils";
import type { Message, Room } from "@/lib/types";

const PAGE_SIZE = 30;

export default function RoomPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [room, setRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // 방 메타데이터 구독
  useEffect(() => {
    if (!id) return;
    const unsub = onSnapshot(doc(getFirebaseFirestore(), "rooms", id), (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setRoom({
          id: snap.id,
          uid: d.uid,
          title: d.title ?? "새 채팅",
          createdAt: d.createdAt?.toMillis?.() ?? Date.now(),
          updatedAt: d.updatedAt?.toMillis?.() ?? Date.now(),
          memorySummary: d.memorySummary,
        });
      }
    });
    return unsub;
  }, [id]);

  // 최근 30개 메시지 구독
  useEffect(() => {
    if (!id) return;
    const q = query(
      collection(getFirebaseFirestore(), "rooms", id, "messages"),
      orderBy("createdAt", "desc"),
      limit(PAGE_SIZE)
    );
    const unsub = onSnapshot(q, (snap) => {
      const msgs = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            role: data.role,
            content: data.content,
            createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
            uid: data.uid,
          } as Message;
        })
        .reverse();
      setMessages(msgs);
    });
    return unsub;
  }, [id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, streaming]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || !user || streaming) return;
    setInput("");
    setError(null);

    // user 메시지 즉시 저장
    const userMsgId = await saveUserMessage(id, user.uid, text);

    // 서버로 스트리밍 요청
    setStreaming(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ roomId: id, message: text, userMessageId: userMsgId }),
      });

      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => "");
        throw new Error(errText || `요청 실패 (${res.status})`);
      }

      // ReadableStream 분해
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        // SSE 형식 "data: {...}\n\n" 파싱
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const part of parts) {
          const line = part.trim();
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (payload === "[DONE]") continue;
          try {
            const json = JSON.parse(payload);
            if (json.error) throw new Error(json.error);
            if (json.content) {
              // 임시 assistant 메시지에 토큰 누적 (onSnapshot이 최종 저장본으로 교체)
              setMessages((prev) => {
                const last = prev[prev.length - 1];
                if (last && last.role === "assistant" && last.id === "streaming") {
                  return [...prev.slice(0, -1), { ...last, content: last.content + json.content }];
                }
                return [
                  ...prev,
                  { id: "streaming", role: "assistant", content: json.content, createdAt: Date.now(), uid: user.uid },
                ];
              });
            }
          } catch {
            // 무시
          }
        }
      }
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "응답 생성에 실패했습니다.");
    } finally {
      setStreaming(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* 헤더 */}
      <div className="border-b border-zinc-200 bg-white px-4 py-3">
        <h2 className="truncate text-sm font-semibold text-zinc-900">
          {room?.title ?? "채팅"}
        </h2>
      </div>

      {/* 메시지 목록 */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          {messages.length === 0 && (
            <p className="py-10 text-center text-sm text-zinc-400">
              첫 메시지를 보내 대화를 시작하세요.
            </p>
          )}
          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} streaming={m.id === "streaming"} />
          ))}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* 에러 */}
      {error && (
        <div className="mx-auto mb-2 w-full max-w-3xl px-4">
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>
        </div>
      )}

      {/* 입력창 */}
      <form onSubmit={handleSend} className="border-t border-zinc-200 bg-white p-3">
        <div className="mx-auto flex max-w-3xl items-center gap-2 rounded-2xl border border-zinc-300 bg-white p-2 shadow-sm focus-within:border-indigo-400">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={streaming ? "AI가 답변 중..." : "메시지를 입력하세요..."}
            disabled={streaming}
            className="flex-1 bg-transparent px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={streaming || !input.trim()}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:opacity-40"
            aria-label="전송"
          >
            <SendIcon />
          </button>
        </div>
      </form>
    </div>
  );
}

function MessageBubble({ message, streaming }: { message: Message; streaming?: boolean }) {
  const isUser = message.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
          isUser
            ? "rounded-br-md bg-indigo-600 text-white"
            : "rounded-bl-md border border-zinc-200 bg-white text-zinc-800"
        }`}
      >
        {message.content}
        {streaming && <span className="ml-0.5 inline-block animate-pulse">▍</span>}
      </div>
    </div>
  );
}

function SendIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}