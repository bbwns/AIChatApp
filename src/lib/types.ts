export type Role = "user" | "assistant";

export interface Message {
  id: string;
  role: Role;
  content: string;
  createdAt: number; // epoch ms
  uid: string;
}

export interface Room {
  id: string;
  uid: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  memorySummary?: string;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/** OpenRouter 스트리밍 청크 */
export interface StreamChunk {
  choices?: {
    delta?: { content?: string };
    finish_reason?: string | null;
  }[];
}