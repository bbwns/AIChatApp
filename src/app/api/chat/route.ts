import { NextResponse } from "next/server";
import { getAdminFirestore, verifyIdToken } from "@/lib/firebaseAdmin";
import { shouldSummarize } from "@/lib/utils";
import type { ChatMessage } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = process.env.OPENROUTER_MODEL ?? "deepseek/deepseek-chat-v3-0324:free";

interface ChatRequestBody {
  roomId: string;
  message: string;
  userMessageId?: string;
}

export async function POST(req: Request) {
  let uid: string;
  let roomId: string;
  let message: string;

  try {
    const body = (await req.json()) as ChatRequestBody;
    roomId = body.roomId;
    message = body.message;

    // 인증: ID 토큰 검증
    const authHeader = req.headers.get("authorization") ?? "";
    const idToken = authHeader.replace(/^Bearer\s+/i, "");
    if (!idToken) {
      return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
    }
    uid = await verifyIdToken(idToken);

    if (!roomId || !message?.trim()) {
      return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
    }
  } catch (err) {
    console.error("auth error", err);
    return NextResponse.json({ error: "인증에 실패했습니다." }, { status: 401 });
  }

  const db = getAdminFirestore();
  const roomRef = db.collection("rooms").doc(roomId);

  // 방 소유권 확인
  const roomSnap = await roomRef.get();
  if (!roomSnap.exists) {
    return NextResponse.json({ error: "방을 찾을 수 없습니다." }, { status: 404 });
  }
  const roomData = roomSnap.data()!;
  if (roomData.uid !== uid) {
    return NextResponse.json({ error: "접근 권한이 없습니다." }, { status: 403 });
  }

  // 컨텍스트 조립: memorySummary + 최근 15개 메시지
  const messages = await buildContext(db, roomId, uid, message);

  // OpenRouter 스트리밍
  const stream = await streamOpenRouter(messages);

  // SSE 스트림 생성 + Firestore 저장
  const encoder = new TextEncoder();
  let assistantContent = "";
  let messageCount = 0;

  const readable = new ReadableStream({
    async start(controller) {
      const reader = stream.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const payload = trimmed.slice(5).trim();
            if (payload === "[DONE]") continue;
            try {
              const json = JSON.parse(payload);
              const delta = json.choices?.[0]?.delta?.content ?? "";
              if (delta) {
                assistantContent += delta;
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ content: delta })}\n\n`)
                );
              }
            } catch {
              // 무시
            }
          }
        }
      } catch (err) {
        console.error("stream error", err);
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ error: "스트리밍 중 오류가 발생했습니다." })}\n\n`)
        );
      } finally {
        // assistant 메시지 저장
        if (assistantContent) {
          await db.collection("rooms").doc(roomId).collection("messages").add({
            role: "assistant",
            content: assistantContent,
            uid,
            createdAt: new Date(),
          });
          await roomRef.update({ updatedAt: new Date() });

          // 메시지 수 확인 후 20개마다 요약
          const countSnap = await db
            .collection("rooms")
            .doc(roomId)
            .collection("messages")
            .count()
            .get();
          messageCount = countSnap.data().count;
          if (shouldSummarize(messageCount)) {
            await summarizeRoom(db, roomId, uid);
          }
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

/** memorySummary + 최근 15개 메시지로 컨텍스트 조립 */
async function buildContext(
  db: ReturnType<typeof getAdminFirestore>,
  roomId: string,
  uid: string,
  currentMessage: string
): Promise<ChatMessage[]> {
  const roomSnap = await db.collection("rooms").doc(roomId).get();
  const memorySummary = roomSnap.data()?.memorySummary as string | undefined;

  const recentSnap = await db
    .collection("rooms")
    .doc(roomId)
    .collection("messages")
    .orderBy("createdAt", "desc")
    .limit(15)
    .get();

  const recent = recentSnap.docs
    .map((d) => d.data() as { role: string; content: string })
    .reverse()
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({ role: m.role as ChatMessage["role"], content: m.content }));

  const systemPrompt = [
    "당신은 친절하고 유용한 한국어 AI 비서입니다.",
    memorySummary
      ? `[이전 대화 요약]\n${memorySummary}\n\n이 요약을 참고해 이전 대화를 기억하고 자연스럽게 이어가세요.`
      : "",
    "아래는 최근 대화 내용입니다.",
  ]
    .filter(Boolean)
    .join("\n");

  return [
    { role: "system", content: systemPrompt },
    ...recent,
    { role: "user", content: currentMessage },
  ];
}

/** OpenRouter 스트리밍 호출 */
async function streamOpenRouter(messages: ChatMessage[]) {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages,
      stream: true,
    }),
  });

  if (!res.ok || !res.body) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenRouter 오류 (${res.status}): ${errText}`);
  }
  return res.body;
}

/** 대화 20개마다 memorySummary 생성 */
async function summarizeRoom(
  db: ReturnType<typeof getAdminFirestore>,
  roomId: string,
  uid: string
) {
  try {
    const snap = await db
      .collection("rooms")
      .doc(roomId)
      .collection("messages")
      .orderBy("createdAt", "asc")
      .limit(100)
      .get();

    const transcript = snap.docs
      .map((d) => {
        const m = d.data() as { role: string; content: string };
        return `${m.role === "user" ? "사용자" : "AI"}: ${m.content}`;
      })
      .join("\n");

    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          {
            role: "system",
            content:
              "당신은 대화 요약 전문가입니다. 아래 대화 내용을 한국어로 간결하게 요약하세요. 핵심 주제, 사용자의 선호/요청, 결정된 사항을 3~5문장으로 정리하세요. 이 요약은 이후 대화에서 이전 맥락을 기억하는 데 사용됩니다.",
          },
          { role: "user", content: transcript },
        ],
        stream: false,
      }),
    });

    if (!res.ok) return;
    const json = await res.json();
    const summary = json.choices?.[0]?.message?.content as string | undefined;
    if (summary) {
      await db.collection("rooms").doc(roomId).update({ memorySummary: summary });
    }
  } catch (err) {
    console.error("summarize error", err);
  }
}