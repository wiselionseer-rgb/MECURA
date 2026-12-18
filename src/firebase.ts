import { initializeApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDocFromServer,
  Firestore
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const isBrowser = typeof window !== 'undefined';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  if (isBrowser) {
    try {
      return initializeFirestore(
        app,
        { experimentalAutoDetectLongPolling: true },
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      return getFirestore(app, firebaseConfig.firestoreDatabaseId);
    }
  }
  return getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = createFirestoreInstance();
export const auth: Auth = isBrowser ? getAuth(app) : ({} as Auth);

if (isBrowser) {
  async function testConnection(attempt = 1) {
    try {
      await getDocFromServer(doc(db, 'settings', 'exchangeRate'));
      console.log('Firestore connection successful');
    } catch (error) {
      if (attempt < 2) {
        setTimeout(() => {
          void testConnection(attempt + 1);
        }, 2000);
        return;
      }
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.warn('Firestore connection check: client temporarily offline, will sync automatically.');
      } else {
        console.warn('Firestore connection test warning:', error);
      }
    }
  }
  void testConnection();
}
