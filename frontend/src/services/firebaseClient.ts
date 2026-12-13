import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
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

export const firebaseClient = {
  isConfigured: isFirebaseConfigured,

  subscribeAuth(callback: (user: User | null) => void): () => void {
    const fb = ensureFirebase();
    if (!fb) {
      callback(null);
      return () => undefined;
    }
    return onAuthStateChanged(fb.auth, callback);
  },

  async signInEmail(email: string, password: string): Promise<User> {
    const fb = ensureFirebase();
    if (!fb) throw new Error('Firebase is not configured.');
    const cred = await signInWithEmailAndPassword(fb.auth, email, password);
    return cred.user;
  },

  async registerEmail(email: string, password: string, displayName: string): Promise<User> {
    const fb = ensureFirebase();
    if (!fb) throw new Error('Firebase is not configured.');
    const cred = await createUserWithEmailAndPassword(fb.auth, email, password);
    if (displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() });
    }
    await setDoc(
      doc(fb.db, 'users', cred.user.uid),
      {
        uid: cred.user.uid,
        email: cred.user.email,
        displayName: displayName.trim() || null,
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
    return cred.user;
  },

  async signInGoogle(): Promise<User> {
    const fb = ensureFirebase();
    if (!fb) throw new Error('Firebase is not configured.');
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(fb.auth, provider);
    await setDoc(
      doc(fb.db, 'users', cred.user.uid),
      {
        uid: cred.user.uid,
        email: cred.user.email,
        displayName: cred.user.displayName,
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
    return cred.user;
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
