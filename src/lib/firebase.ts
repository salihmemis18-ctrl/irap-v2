'use client';
import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, getFirestore, type Firestore } from 'firebase/firestore';

export const firebaseConfig: FirebaseOptions = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const yapilandirildi = !!firebaseConfig.apiKey && !!firebaseConfig.projectId;

// Yapılandırma yoksa (ör. ilk derleme) uygulama açılır ama "yapılandırma eksik" uyarısı gösterir.
const etkin: FirebaseOptions = yapilandirildi ? firebaseConfig : { apiKey: 'yapilandirma-eksik', projectId: 'yapilandirma-eksik', appId: 'yapilandirma-eksik' };
export const app = getApps().length ? getApp() : initializeApp(etkin);
export const auth = getAuth(app);

let _db: Firestore;
try {
  _db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
} catch {
  _db = getFirestore(app);
}
export const db = _db;

/**
 * Başka bir kullanıcı adına hesap açmak için ikinci uygulama örneği.
 * Böylece yöneticinin kendi oturumu kapanmaz. Hesap açılınca yeni kullanıcıya
 * şifre belirleme e-postası gönderilir; şifreyi kimse görmez.
 */
export function ikincilAuth() {
  const ad = 'kullanici-olusturma';
  const a = getApps().find(x => x.name === ad) ?? initializeApp(firebaseConfig, ad);
  return getAuth(a);
}
