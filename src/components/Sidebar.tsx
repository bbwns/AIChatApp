"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { listRooms, deleteRoom } from "@/lib/firestore";
import type { Room } from "@/lib/types";
import { cn } from "@/lib/utils";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { user, signOutUser } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!user) return;
    listRooms(user.uid).then(setRooms).catch(console.error);
  }, [user, pathname]);

  const handleNewChat = () => {
    router.push("/");
    onClose();
  };

  const handleDelete = async (e: React.MouseEvent, roomId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm("이 채팅방을 삭제할까요?")) return;
    await deleteRoom(roomId);
    setRooms((prev) => prev.filter((r) => r.id !== roomId));
    if (pathname === `/room/${roomId}`) router.push("/");
  };

  const content = (
    <div className="flex h-full flex-col bg-zinc-900 text-zinc-100">
      <div className="p-3">
        <button
          onClick={handleNewChat}
          className="flex w-full items-center gap-2 rounded-lg border border-zinc-700 px-3 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-zinc-800"
        >
          <PlusIcon />
          새 채팅
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-2">
        <p className="px-2 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
          채팅방
        </p>
        {rooms.length === 0 && (
          <p className="px-2 py-2 text-sm text-zinc-500">아직 채팅방이 없습니다.</p>
        )}
        <ul className="space-y-0.5">
          {rooms.map((room) => {
            const active = pathname === `/room/${room.id}`;
            return (
              <li key={room.id}>
                <Link
                  href={`/room/${room.id}`}
                  onClick={onClose}
                  className={cn(
                    "group flex items-center justify-between gap-1 rounded-lg px-2 py-2 text-sm transition",
                    active
                      ? "bg-zinc-700/70 text-white"
                      : "text-zinc-300 hover:bg-zinc-800"
                  )}
                >
                  <span className="truncate">{room.title}</span>
                  <button
                    onClick={(e) => handleDelete(e, room.id)}
                    className="shrink-0 rounded p-1 text-zinc-500 opacity-0 transition hover:bg-zinc-600 hover:text-red-400 group-hover:opacity-100"
                    aria-label="삭제"
                  >
                    <TrashIcon />
                  </button>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="border-t border-zinc-800 p-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-700 text-sm font-semibold">
            {user?.displayName?.[0] ?? "?"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user?.displayName ?? "사용자"}</p>
            <p className="truncate text-xs text-zinc-500">{user?.email}</p>
          </div>
          <button
            onClick={signOutUser}
            className="shrink-0 rounded p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
            aria-label="로그아웃"
          >
            <LogoutIcon />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* 데스크톱: 고정 사이드바 */}
      <aside className="hidden w-72 shrink-0 border-r border-zinc-800 md:block">
        {content}
      </aside>

      {/* 모바일: 드로어 */}
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={onClose}
          />
          <aside className="absolute inset-y-0 left-0 w-72 shadow-xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 6h18M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}