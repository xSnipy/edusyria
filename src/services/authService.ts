import type { User } from 'firebase/auth';
import {
  ADMIN_EMAIL,
  FIREBASE_API_KEY,
  FIREBASE_PROJECT_ID,
  isDatabaseConfigured,
} from './firebaseConfig';

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
}

let authPromise: Promise<import('firebase/auth').Auth> | null = null;

async function getFirebaseAuth() {
  if (!isDatabaseConfigured()) {
    throw new Error('Database not configured');
  }
  if (!authPromise) {
    authPromise = (async () => {
      const [{ initializeApp, getApps }, authMod] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
      ]);
      const app =
        getApps()[0] ??
        initializeApp({
          apiKey: FIREBASE_API_KEY,
          authDomain: `${FIREBASE_PROJECT_ID}.firebaseapp.com`,
          projectId: FIREBASE_PROJECT_ID,
        });
      return authMod.getAuth(app);
    })();
  }
  return authPromise;
}

function mapUser(u: User | null): AuthUser | null {
  if (!u || !u.email) return null;
  return {
    uid: u.uid,
    email: u.email,
    displayName: u.displayName?.trim() || u.email.split('@')[0] || 'Student',
    photoURL: u.photoURL ?? undefined,
  };
}

export function isAdminUser(user: AuthUser | null): boolean {
  if (!user || !ADMIN_EMAIL) return false;
  return user.email.toLowerCase() === ADMIN_EMAIL;
}

export async function signInWithGmailPopup(): Promise<AuthUser> {
  const [auth, { GoogleAuthProvider, signInWithPopup }] = await Promise.all([
    getFirebaseAuth(),
    import('firebase/auth'),
  ]);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const mapped = mapUser(cred.user);
  if (!mapped) {
    throw new Error('Google sign-in did not return an email address.');
  }
  return mapped;
}

export async function signOutAccount(): Promise<void> {
  const [auth, { signOut }] = await Promise.all([
    getFirebaseAuth(),
    import('firebase/auth'),
  ]);
  await signOut(auth);
}

export async function getFreshIdToken(): Promise<string> {
  const auth = await getFirebaseAuth();
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Please sign in with Gmail first.');
  }
  return current.getIdToken();
}

export function subscribeAuthState(
  callback: (user: AuthUser | null) => void
): () => void {
  if (!isDatabaseConfigured()) {
    callback(null);
    return () => {};
  }

  let active = true;
  let unsubscribeFn: (() => void) | null = null;

  Promise.all([getFirebaseAuth(), import('firebase/auth')])
    .then(([auth, { onAuthStateChanged }]) => {
      if (!active) return;
      unsubscribeFn = onAuthStateChanged(auth, (u) => {
        if (active) callback(mapUser(u));
      });
    })
    .catch(() => {
      if (active) callback(null);
    });

  return () => {
    active = false;
    unsubscribeFn?.();
  };
}
