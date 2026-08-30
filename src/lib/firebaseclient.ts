import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Firebase 설정 누락 시 명확한 에러 안내
function assertFirebaseConfig() {
  const missing = (
    Object.entries(firebaseConfig) as [string, string | undefined][]
  )
    .filter(([, v]) => !v)
    .map(([k]) => k);
  if (missing.length > 0) {
    throw new Error(
      `Firebase 설정이 누락되었습니다: ${missing.join(", ")}. ` +
        "Firebase 콘솔에서 프로젝트를 만들고 .env.local에 값을 입력해 주세요."
    );
  }
}

// 클라이언트 싱글턴: HMR/중복 초기화 방지
export function getFirebaseApp() {
  assertFirebaseConfig();
  if (getApps().length === 0) {
    return initializeApp(firebaseConfig);
  }
  return getApp();
}

export function getFirebaseAuth() {
  return getAuth(getFirebaseApp());
}

export function getFirebaseFirestore() {
  return getFirestore(getFirebaseApp());
}