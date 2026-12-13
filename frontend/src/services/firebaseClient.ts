import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  Firestore,
  collection,
  doc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { APP_CONFIG, isFirebaseConfigured } from '@/config/env';
import { AccentColor, Conversation, DiagnosticReport, ThemeMode } from '@/types/hardware';

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let redirectChecked = false;

function ensureFirebase(): { auth: Auth; db: Firestore } | null {
  if (!isFirebaseConfigured()) {
    return null;
  }
  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0]! : initializeApp(APP_CONFIG.firebase);
  }
  if (!authInstance) {
    authInstance = getAuth(appInstance);
  }
  if (!dbInstance) {
    dbInstance = getFirestore(appInstance);
  }
  return { auth: authInstance, db: dbInstance };
}

async function upsertUserProfileBestEffort(db: Firestore, user: User, fallbackName?: string) {
  try {
    await setDoc(
      doc(db, 'users', user.uid),
      {
        uid: user.uid,
        email: user.email,
        displayName: fallbackName?.trim() || user.displayName || null,
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
  } catch {
    // Non-fatal: Auth sign-in still succeeds even if Firestore DB/rules are not yet provisioned
  }
}

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Redirecting to Google sign-in...';
    case 'auth/operation-not-allowed':
      return 'This sign-in provider is not enabled in Firebase Console → Authentication → Sign-in method.';
    case 'auth/unauthorized-domain':
      return `Domain '${typeof window !== 'undefined' ? window.location.hostname : ''}' is not in Firebase Authorized Domains.`;
    default:
      return error instanceof Error ? error.message : 'Authentication failed.';
  }
}

export const firebaseClient = {
  isConfigured: isFirebaseConfigured,

  subscribeAuth(callback: (user: User | null) => void): () => void {
    const fb = ensureFirebase();
    if (!fb) {
      callback(null);
      return () => undefined;
    }

    if (!redirectChecked) {
      redirectChecked = true;
      getRedirectResult(fb.auth)
        .then((res) => {
          if (res?.user) {
            void upsertUserProfileBestEffort(fb.db, res.user);
          }
        })
        .catch(() => undefined);
    }

    return onAuthStateChanged(fb.auth, callback);
  },

  async signInEmail(email: string, password: string): Promise<User> {
    const fb = ensureFirebase();
    if (!fb) throw new Error('Firebase is not configured.');
    const cred = await signInWithEmailAndPassword(fb.auth, email, password);
    void upsertUserProfileBestEffort(fb.db, cred.user);
    return cred.user;
  },

  async registerEmail(email: string, password: string, displayName: string): Promise<User> {
    const fb = ensureFirebase();
    if (!fb) throw new Error('Firebase is not configured.');
    const cred = await createUserWithEmailAndPassword(fb.auth, email, password);
    if (displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() }).catch(() => undefined);
    }
    await upsertUserProfileBestEffort(fb.db, cred.user, displayName);
    return cred.user;
  },

  async signInGoogle(): Promise<User | null> {
    const fb = ensureFirebase();
    if (!fb) throw new Error('Firebase is not configured.');
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      const cred = await signInWithPopup(fb.auth, provider);
      await upsertUserProfileBestEffort(fb.db, cred.user);
      return cred.user;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      if (code === 'auth/popup-blocked') {
        await signInWithRedirect(fb.auth, provider);
        return null;
      }
      throw err;
    }
  },

  async resetPassword(email: string): Promise<void> {
    const fb = ensureFirebase();
    if (!fb) throw new Error('Firebase is not configured.');
    await sendPasswordResetEmail(fb.auth, email);
  },

  async logout(): Promise<void> {
    const fb = ensureFirebase();
    if (!fb) return;
    await signOut(fb.auth);
  },

  async syncPreferences(
    userId: string,
    prefs: {
      theme: ThemeMode;
      accentColor: AccentColor;
      animationsEnabled: boolean;
      reducedMotion: boolean;
      cloudSyncEnabled: boolean;
    },
  ): Promise<void> {
    const fb = ensureFirebase();
    if (!fb) return;
    await setDoc(
      doc(fb.db, 'users', userId, 'settings', 'preferences'),
      { ...prefs, updatedAt: new Date().toISOString() },
      { merge: true },
    );
  },

  async syncConversation(userId: string, conversation: Conversation): Promise<void> {
    const fb = ensureFirebase();
    if (!fb) return;
    const batch = writeBatch(fb.db);
    const convRef = doc(fb.db, 'users', userId, 'conversations', conversation.id);
    batch.set(
      convRef,
      {
        id: conversation.id,
        title: conversation.title.slice(0, 160),
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
      },
      { merge: true },
    );
    for (const msg of conversation.messages.slice(-50)) {
      const msgRef = doc(
        fb.db,
        'users',
        userId,
        'conversations',
        conversation.id,
        'messages',
        msg.id,
      );
      batch.set(msgRef, {
        id: msg.id,
        role: msg.role,
        content: msg.content.slice(0, 19000),
        createdAt: msg.createdAt,
        mode: msg.mode,
        model: msg.model ?? null,
      });
    }
    await batch.commit();
  },

  async loadConversations(userId: string): Promise<Conversation[]> {
    const fb = ensureFirebase();
    if (!fb) return [];
    const convSnap = await getDocs(
      query(collection(fb.db, 'users', userId, 'conversations'), orderBy('updatedAt', 'desc')),
    );
    const results: Conversation[] = [];
    for (const convDoc of convSnap.docs) {
      const data = convDoc.data();
      const msgSnap = await getDocs(
        query(
          collection(fb.db, 'users', userId, 'conversations', convDoc.id, 'messages'),
          orderBy('createdAt', 'asc'),
        ),
      );
      results.push({
        id: convDoc.id,
        title: String(data.title ?? 'Conversation'),
        createdAt: String(data.createdAt ?? new Date().toISOString()),
        updatedAt: String(data.updatedAt ?? new Date().toISOString()),
        messages: msgSnap.docs.map((m) => {
          const md = m.data();
          return {
            id: m.id,
            role: md.role === 'assistant' ? 'assistant' : 'user',
            content: String(md.content ?? ''),
            createdAt: String(md.createdAt ?? new Date().toISOString()),
            mode: md.mode === 'live' ? 'live' : 'demo',
            model: typeof md.model === 'string' ? md.model : undefined,
          };
        }),
      });
    }
    return results;
  },

  async syncSanitizedDiagnosticSummary(
    userId: string,
    report: DiagnosticReport,
  ): Promise<void> {
    const fb = ensureFirebase();
    if (!fb) return;
    await setDoc(doc(fb.db, 'users', userId, 'diagnostics', report.id), {
      id: report.id,
      generatedAt: report.generatedAt,
      platform: report.platform,
      isLinux: report.isLinux,
      ollamaAvailable: report.ollamaAvailable,
      missingUtilities: report.missingUtilities,
      summary: report.summary.slice(0, 1900),
    });
  },
};
