import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getFirestore,
  onSnapshot,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import { getFunctions, httpsCallable, type Functions } from 'firebase/functions';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyBhR6vemdZO1IxAcIwh6u4FtN__zV597Bo',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'mk-nivaas.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'mk-nivaas',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'mk-nivaas.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '203272063325',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:203272063325:web:69e4e075b87077251080b4',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-1JQKQPR77F',
};

export interface FirebaseInitResult {
  ready: boolean;
  error: string | null;
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let functionsInstance: Functions | null = null;

function ensureInstances() {
  if (!appInstance) {
    appInstance = initializeApp(firebaseConfig);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
    functionsInstance = getFunctions(appInstance, 'us-central1');
  }
  return {
    app: appInstance,
    auth: authInstance!,
    db: dbInstance!,
    functions: functionsInstance!,
  };
}

export function getFirebaseServices() {
  return ensureInstances();
}

export async function initFirebase(): Promise<FirebaseInitResult> {
  try {
    const { auth } = ensureInstances();

    // Wait briefly for Firebase Auth to restore any persisted Admin session
    // before falling back to anonymous sign-in.
    const existingUser = await new Promise<User | null>((resolve) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(auth.currentUser);
        }
      }, 2500);

      const unsubscribe = onAuthStateChanged(
        auth,
        (user) => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timer);
            unsubscribe();
            resolve(user);
          }
        },
        () => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timer);
            unsubscribe();
            resolve(null);
          }
        }
      );
    });

    if (!existingUser) {
      await signInAnonymously(auth);
    }

    return { ready: true, error: null };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';

    let message =
      'Live booking calendar is temporarily unavailable. You can still browse cabin info, weather, and roof snow load status.';
    if (code === 'auth/configuration-not-found' || code === 'auth/operation-not-allowed') {
      message =
        'Guest access is currently disabled in Firebase Authentication (enable Anonymous sign-in to load live availability).';
    } else if (code === 'auth/invalid-api-key') {
      message = 'Firebase configuration error: invalid API key.';
    }

    return { ready: false, error: message };
  }
}

export {
  addDoc,
  collection,
  deleteDoc,
  doc,
  httpsCallable,
  onAuthStateChanged,
  onSnapshot,
  query,
  setDoc,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  Timestamp,
  updateDoc,
};
