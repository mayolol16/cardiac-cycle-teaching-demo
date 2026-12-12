export interface FirebaseConfig {
  apiKey: string;
  authDomain?: string;
  databaseURL: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  source?: 'local' | 'env';
}

const FIREBASE_LS_KEY = 'cardiac_firebase_config';
const PASSCODE_LS_KEY = 'cardiac_instructor_passcode';
const AUTH_SESSION_KEY = 'cardiac_instructor_authed';

export function getFirebaseConfig(): FirebaseConfig | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(FIREBASE_LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<FirebaseConfig> & { disabled?: boolean };
        if (parsed.disabled) return null;
        if (parsed.apiKey && parsed.databaseURL && parsed.projectId) {
          return {
            apiKey: parsed.apiKey,
            authDomain: parsed.authDomain,
            databaseURL: parsed.databaseURL,
            projectId: parsed.projectId,
            storageBucket: parsed.storageBucket,
            messagingSenderId: parsed.messagingSenderId,
            appId: parsed.appId,
            source: 'local',
          };
        }
      }
    }
  } catch {
    // ignore
  }

  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  const apiKey = env.VITE_FIREBASE_API_KEY?.trim() || '';
  const databaseURL = env.VITE_FIREBASE_DATABASE_URL?.trim() || '';
  const projectId = env.VITE_FIREBASE_PROJECT_ID?.trim() || '';

  if (apiKey && databaseURL && projectId) {
    return {
      apiKey,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
      databaseURL,
      projectId,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '',
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
      appId: env.VITE_FIREBASE_APP_ID?.trim() || '',
      source: 'env',
    };
  }

  return null;
}

export function saveFirebaseConfig(cfg: FirebaseConfig): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(FIREBASE_LS_KEY, JSON.stringify(cfg));
    }
  } catch {
    // ignore
  }
}

export function clearFirebaseConfig(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(FIREBASE_LS_KEY, JSON.stringify({ disabled: true }));
    }
  } catch {
    // ignore
  }
}

export function getInstructorPasscode(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const custom = window.localStorage.getItem(PASSCODE_LS_KEY);
      if (custom && custom.trim()) return custom.trim();
    }
  } catch {
    // ignore
  }
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  return env.VITE_INSTRUCTOR_PASSCODE?.trim() || 'CARDIAC101';
}

export function isDefaultPasscode(): boolean {
  return getInstructorPasscode() === 'CARDIAC101';
}

export function saveInstructorPasscode(newCode: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (!newCode.trim()) window.localStorage.removeItem(PASSCODE_LS_KEY);
      else window.localStorage.setItem(PASSCODE_LS_KEY, newCode.trim());
    }
  } catch {
    // ignore
  }
}

export function isInstructorAuthed(): boolean {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage.getItem(AUTH_SESSION_KEY) === '1';
    }
  } catch {
    // ignore
  }
  return false;
}

export function setInstructorAuthed(val: boolean): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (val) window.sessionStorage.setItem(AUTH_SESSION_KEY, '1');
      else window.sessionStorage.removeItem(AUTH_SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

export function getOrCreateClientId(prefix = 'stu'): string {
  const key = `cardiac_client_id_${prefix}`;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const existing = window.sessionStorage.getItem(key);
      if (existing) return existing;
      const fresh = `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
      window.sessionStorage.setItem(key, fresh);
      return fresh;
    }
  } catch {
    // ignore
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Desktop';
  const ua = navigator.userAgent || '';
  if (/iPhone|Android.*Mobile|Mobile/i.test(ua)) return 'Mobile';
  if (/iPad|Tablet/i.test(ua)) return 'Tablet';
  return 'Desktop';
}
