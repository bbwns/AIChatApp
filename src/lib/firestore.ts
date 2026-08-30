import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  getDocs,
  query,
  orderBy,
  limit,
  serverTimestamp,
  updateDoc,
  where,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { getFirebaseFirestore } from "@/lib/firebaseclient";
import { truncateTitle } from "@/lib/utils";
import type { Message, Room } from "@/lib/types";

const db = () => getFirebaseFirestore();

/** 새 채팅방 생성 (첫 user 메시지로 제목 자동 생성) */
export async function createRoom(uid: string, firstMessage: string) {
  const roomRef = await addDoc(collection(db(), "rooms"), {
    uid,
    title: truncateTitle(firstMessage),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return roomRef.id;
}

/** 방 목록 (최근순) */
export async function listRooms(uid: string): Promise<Room[]> {
  const q = query(
    collection(db(), "rooms"),
    where("uid", "==", uid),
    orderBy("updatedAt", "desc"),
    limit(100)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => roomFromDoc(d));
}

/** 방 삭제 (하위 messages도 함께) */
export async function deleteRoom(roomId: string) {
  const msgs = await getDocs(collection(db(), "rooms", roomId, "messages"));
  await Promise.all(
    msgs.docs.map((m) => deleteDoc(m.ref))
  );
  await deleteDoc(doc(db(), "rooms", roomId));
}

/** user 메시지 즉시 저장 */
export async function saveUserMessage(roomId: string, uid: string, content: string) {
  const ref = await addDoc(collection(db(), "rooms", roomId, "messages"), {
    role: "user",
    content,
    uid,
    createdAt: serverTimestamp(),
  });
  await updateDoc(doc(db(), "rooms", roomId), {
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

/** 최근 메시지 N개 조회 (페이징용) */
export async function fetchRecentMessages(
  roomId: string,
  count: number
): Promise<Message[]> {
  const q = query(
    collection(db(), "rooms", roomId, "messages"),
    orderBy("createdAt", "desc"),
    limit(count)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => messageFromDoc(d)).reverse();
}

function roomFromDoc(d: QueryDocumentSnapshot): Room {
  const data = d.data();
  return {
    id: d.id,
    uid: data.uid,
    title: data.title ?? "새 채팅",
    createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
    updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
    memorySummary: data.memorySummary,
  };
}

function messageFromDoc(d: QueryDocumentSnapshot): Message {
  const data = d.data();
  return {
    id: d.id,
    role: data.role,
    content: data.content,
    createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
    uid: data.uid,
  };
}