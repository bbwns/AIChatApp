# AI 채팅 웹앱 (AIChatApp)

군대 **사지방**(매번 초기화되는 PC)에서도 브라우저로 접속해 구글 로그인만 하면, **어디서든 동일한 대화**를 이어갈 수 있는 AI 채팅 웹앱입니다.

모든 데이터는 Firebase Firestore에 클라우드 저장되므로 **설치형 프로그램 없이** 어느 PC에서나 이어집니다.

## 📌 현재 진행 상태 (2026-08-30)

### ✅ 완료
- Next.js 16 (App Router) + TypeScript + Tailwind v4 앱 구현 완료
- `npm run build` 프로덕션 빌드 성공
- Firebase CLI(`firebase-tools 15.28.2`) 설치 완료
- 개발 서버 실행 확인 (`npm run dev` → `http://localhost:3000`)

### 🔲 남은 작업 (다음에 이어서)
- [ ] Firebase 콘솔에서 프로젝트 생성
- [ ] Google 로그인 활성화 + Firestore 생성
- [ ] `.env.local`에 실제 키 입력 (현재 빈 값)
- [ ] `firebase login` 후 `firestore.rules` 배포
- [ ] OpenRouter API 키 입력
- [ ] Vercel 배포

> 💡 **이어서 할 때**: `firebase login --no-localhost` 로 로그인부터 진행하면 됩니다.

## 기술 스택

- **Next.js 16** (App Router) + **TypeScript**
- **Tailwind CSS v4**
- **Firebase Auth** — Google 로그인
- **Firebase Firestore** — 모든 데이터 (rooms / messages / memorySummary)
- **OpenRouter** — AI 스트리밍 응답
- 배포: **Vercel**

## 기능

- ✅ 구글 로그인 (인증 상태 로딩 스피너로 블로킹)
- ✅ 좌측 채팅방 사이드바 (새 채팅 / 방 목록 / 삭제) — 모바일 드로어 대응
- ✅ 첫 메시지로 방 제목 자동 생성
- ✅ user 메시지는 클라이언트에서 즉시 저장
- ✅ assistant 답변은 서버 `/api/chat`이 OpenRouter 스트리밍 후 **Admin SDK**로 저장
- ✅ 방 열람 시 최근 30개 메시지 페이징 (onSnapshot 실시간 구독)
- ✅ **메모리 기능**: 대화 20개마다 LLM으로 요약 생성 → `rooms/{roomId}.memorySummary`에 저장, 새 대화 시 memorySummary + 최근 15개 메시지를 컨텍스트에 포함
- ✅ Firestore 보안 규칙: **본인 uid만** 자신의 데이터 접근
- ✅ 한국어 UI, 모바일/데스크톱 반응형

## 시작하기

### 1. Firebase 설정

1. [Firebase 콘솔](https://console.firebase.google.com)에서 프로젝트 생성
2. **Authentication → Sign-in method → Google** 활성화
   - Authorized domains에 `localhost`, 배포 후 Vercel 도메인 추가 (사지방 접속 필수)
3. **Firestore Database** 생성
4. **프로젝트 설정 → 서비스 계정**에서 키 생성 (Admin SDK용 JSON)
   - 여기서 `project_id`, `client_email`, `private_key` 확인
5. 웹 앱 등록 → `apiKey`, `authDomain`, `projectId`, `appId` 확인

### 2. OpenRouter 설정

- [OpenRouter](https://openrouter.ai) 가입 후 API 키 발급

### 3. 환경변수 (.env.local)

```bash
# Firebase 클라이언트 (브라우저 노출 가능)
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...

# Firebase Admin (서버 전용)
FIREBASE_PROJECT_ID=...
FIREBASE_CLIENT_EMAIL=...
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n..."   # \n 유지

# OpenRouter
OPENROUTER_API_KEY=...
OPENROUTER_MODEL=deepseek/deepseek-chat-v3-0324:free   # 선택
```

### 4. 웹 앱 실행

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:3000` 접속 → 구글 로그인 → 채팅 시작.

### 5. Firestore 보안 규칙 배포

`firestore.rules`를 Firebase 콘솔에 적용하거나 CLI로 배포:

```bash
firebase deploy --only firestore:rules
```

## Firestore 데이터 구조

```
rooms/{roomId}
  ├─ uid          # 소유자 uid
  ├─ title        # 방 제목 (첫 메시지에서 자동 생성)
  ├─ createdAt / updatedAt
  ├─ memorySummary           # 20개 메시지마다 갱신되는 요약
  └─ messages/{messageId}
       ├─ role      # user | assistant
       ├─ content
       ├─ uid
       └─ createdAt
```

## Vercel 배포

1. GitHub에 푸시
2. Vercel → 새 프로젝트 import
3. 환경변수 `.env.local` 내용을 Vercel 대시보드에 전부 입력
4. 배포 후 Vercel 도메인을 Firebase Authorized domains에 추가
