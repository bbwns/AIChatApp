"use client";

import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Sidebar } from "@/components/Sidebar";
import { GoogleAuthButton } from "@/components/GoogleAuthButton";

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, configError } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Firebase 설정 누락: 안내 화면
  if (configError) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-zinc-50 px-4">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
          <WarnIcon />
        </div>
        <h1 className="mb-2 text-xl font-bold text-zinc-900">Firebase 설정 필요</h1>
        <p className="max-w-md text-center text-sm text-zinc-600">{configError}</p>
        <p className="mt-4 max-w-md text-center text-xs text-zinc-400">
          Firebase 콘솔에서 프로젝트를 만들고, <code className="rounded bg-zinc-100 px-1">.env.local</code>에
          값을 입력한 뒤 서버를 재시작하세요.
        </p>
      </div>
    );
  }

  // 인증 상태 확인 중: 로딩 스피너
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-zinc-50">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-zinc-300 border-t-indigo-600" />
      </div>
    );
  }

  // 미로그인: 구글 로그인 화면
  if (!user) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-zinc-50 px-4">
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-lg">
          <ChatIcon />
        </div>
        <h1 className="mb-2 text-2xl font-bold text-zinc-900">AI 채팅</h1>
        <p className="mb-8 max-w-sm text-center text-sm text-zinc-500">
          구글 로그인만 하면 어디서든 동일한 대화를 이어갈 수 있어요.
          <br />
          (사지방 PC에서도 데이터는 클라우드에 안전하게 저장됩니다)
        </p>
        <GoogleAuthButton />
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* 모바일 헤더 */}
        <header className="flex items-center gap-2 border-b border-zinc-200 bg-white px-3 py-2 md:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100"
            aria-label="메뉴"
          >
            <MenuIcon />
          </button>
          <span className="text-sm font-semibold text-zinc-800">AI 채팅</span>
        </header>
        <main className="min-h-0 flex-1">{children}</main>
      </div>
    </div>
  );
}

function ChatIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WarnIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
    </svg>
  );
}