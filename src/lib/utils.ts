import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** 첫 메시지 앞부분으로 방 제목 생성 */
export function truncateTitle(text: string, max = 30): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max) + "…";
}

/** 메시지 인덱스가 20의 배수인지 (0-indexed, 20번째 메시지마다 요약) */
export function shouldSummarize(messageIndex: number): boolean {
  return messageIndex > 0 && messageIndex % 20 === 0;
}

/** Firestore 타임스탬프/숫자를 epoch ms로 정규화 */
export function toEpochMs(value: unknown): number {
  if (typeof value === "number") return value;
  if (value && typeof value === "object" && "toMillis" in value) {
    return (value as { toMillis(): number }).toMillis();
  }
  return Date.now();
}