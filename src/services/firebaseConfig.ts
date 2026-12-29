// Shared Firebase Web configuration injected at build time via .env (local) or GitHub Secrets
export const FIREBASE_PROJECT_ID =
  (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim() ?? '';

export const FIREBASE_API_KEY =
  (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim() ?? '';

export const ADMIN_EMAIL =
  ((import.meta.env.VITE_ADMIN_EMAIL as string | undefined)?.trim() ?? '').toLowerCase();

export const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

export function isDatabaseConfigured(): boolean {
  return FIREBASE_PROJECT_ID.length > 0 && FIREBASE_API_KEY.length > 0;
}
