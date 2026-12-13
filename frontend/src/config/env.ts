export const APP_CONFIG = {
  defaultMode: (import.meta.env.VITE_DEFAULT_MODE === 'live' ? 'live' : 'demo') as 'live' | 'demo',
  defaultLiveApiUrl: (import.meta.env.VITE_LIVE_API_URL as string | undefined) || 'http://127.0.0.1:3001',
  defaultLocalApiKey: (import.meta.env.VITE_LOCAL_API_KEY as string | undefined) || '',
  firebase: {
    apiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined) || '',
    authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) || '',
    projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) || '',
    storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) || '',
    messagingSenderId:
      (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) || '',
    appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) || '',
    measurementId: (import.meta.env.VITE_FIREBASE_MEASUREMENT_ID as string | undefined) || '',
  },
};

export function isFirebaseConfigured(): boolean {
  return Boolean(
    APP_CONFIG.firebase.apiKey &&
      APP_CONFIG.firebase.authDomain &&
      APP_CONFIG.firebase.projectId,
  );
}
