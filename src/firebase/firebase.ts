import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

// Pass explicit firestoreDatabaseId from firebase-applet-config.json (CRITICAL)
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  details?: Record<string, unknown>;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  details?: Record<string, unknown>
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
    ...(details ? { details } : {}),
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export interface RememberedGoogleAccount {
  email: string;
  displayName: string;
  photoURL: string | null;
  lastUsedAt: number;
}

const REMEMBERED_ACCOUNTS_KEY = 'racing_car_2027_google_accounts_v1';

export function loadRememberedGoogleAccounts(): RememberedGoogleAccount[] {
  try {
    const raw = localStorage.getItem(REMEMBERED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RememberedGoogleAccount =>
          Boolean(item) &&
          typeof item.email === 'string' &&
          item.email.includes('@') &&
          typeof item.displayName === 'string'
      )
      .slice(0, 6);
  } catch {
    return [];
  }
}

export function rememberGoogleAccount(user: User): RememberedGoogleAccount[] {
  const email = user.email?.trim();
  if (!email) return loadRememberedGoogleAccounts();
  const existing = loadRememberedGoogleAccounts().filter(
    (a) => a.email.toLowerCase() !== email.toLowerCase()
  );
  const next: RememberedGoogleAccount[] = [
    {
      email,
      displayName: user.displayName?.trim() || email.split('@')[0] || 'Compte Google',
      photoURL: user.photoURL || null,
      lastUsedAt: Date.now(),
    },
    ...existing,
  ].slice(0, 6);
  try {
    localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function removeRememberedGoogleAccount(email: string): RememberedGoogleAccount[] {
  const target = email.trim().toLowerCase();
  const next = loadRememberedGoogleAccounts().filter((a) => a.email.toLowerCase() !== target);
  try {
    localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export async function signInWithGoogle(options?: {
  loginHint?: string;
  forceAccountPicker?: boolean;
}): Promise<User> {
  const provider = new GoogleAuthProvider();
  const hint = options?.loginHint?.trim();
  if (hint && !options?.forceAccountPicker) {
    provider.setCustomParameters({ login_hint: hint });
  } else {
    provider.setCustomParameters({ prompt: 'select_account' });
  }
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

export { onAuthStateChanged, type User };
