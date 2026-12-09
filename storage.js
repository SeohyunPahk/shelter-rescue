import { CONFIG } from './config.js';

const PREFIX = 'shelter-rescue:v1:';
export async function hashCode(code) {
  if (!globalThis.crypto?.subtle) throw new Error('HTTPS 또는 localhost 주소에서 접속해 주세요.');
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export class AccessError extends Error {}

export async function createStorage() {
  const configured = ['apiKey', 'authDomain', 'projectId', 'appId'].every(k => CONFIG.firebase[k]);
  const partial = Object.values(CONFIG.firebase).some(Boolean);
  if (CONFIG.mode !== 'local' && !configured && (partial || CONFIG.mode === 'firebase')) {
    throw new Error('Firebase 설정이 완성되지 않았습니다. config.js의 네 항목을 확인해 주세요.');
  }
  if (CONFIG.mode === 'local' || !configured) return localAdapter();
  return firebaseAdapter(); // Never silently fall back after a Firebase error.
}

function localAdapter() {
  let authorizedUntil = 0;
  const check = () => {
    if (Date.now() >= authorizedUntil) throw new AccessError('접근 시간이 만료되었습니다. 구조대 코드를 다시 입력해 주세요.');
  };
  return {
    mode: 'local',
    async authorize(code) {
      if (await hashCode(code) !== CONFIG.localRescuerCodeHash) throw new AccessError('접근 코드가 올바르지 않습니다.');
      authorizedUntil = Date.now() + Math.min(CONFIG.sessionMinutes, 15) * 60000;
    },
    async lock() { authorizedUntil = 0; },
    async get(id, role = 'user') {
      if (role === 'rescuer') check();
      const raw = localStorage.getItem(PREFIX + id);
      return raw ? JSON.parse(raw) : null;
    },
    async save(id, profile) {
      localStorage.setItem(PREFIX + id, JSON.stringify({ profile, updatedAt: new Date().toISOString() }));
    },
    async reset(id) { check(); localStorage.removeItem(PREFIX + id); },
  };
}

async function firebaseAdapter() {
  const version = '11.10.0';
  const [appSdk, authSdk, dbSdk] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${version}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${version}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${version}/firebase-firestore.js`),
  ]);
  const app = appSdk.initializeApp(CONFIG.firebase);
  const auth = authSdk.getAuth(app);
  const db = dbSdk.getFirestore(app);
  if (CONFIG.emulators) {
    authSdk.connectAuthEmulator(auth, CONFIG.emulators.auth, { disableWarnings: true });
    dbSdk.connectFirestoreEmulator(db, CONFIG.emulators.firestoreHost, CONFIG.emulators.firestorePort);
  }
  await authSdk.setPersistence(auth, authSdk.browserLocalPersistence);
  await auth.authStateReady();
  if (!auth.currentUser) await authSdk.signInAnonymously(auth);
  const uid = auth.currentUser.uid;
  const session = dbSdk.doc(db, 'rescuerSessions', uid);
  let authorizedUntil = 0;
  const ref = id => dbSdk.doc(db, 'shelters', id);
  const check = () => {
    if (Date.now() >= authorizedUntil) throw new AccessError('접근 시간이 만료되었습니다. 구조대 코드를 다시 입력해 주세요.');
  };
  return {
    mode: 'firebase',
    async authorize(code) {
      // The protected server-side config contains the gate hash, never this site.
      try {
        await dbSdk.setDoc(session, { codeHash: await hashCode(code), createdAt: dbSdk.serverTimestamp() });
        authorizedUntil = Date.now() + Math.min(CONFIG.sessionMinutes, 15) * 60000;
      } catch (error) {
        if (error.code === 'permission-denied') throw new AccessError('접근 코드가 올바르지 않거나 서버 접근 설정이 완료되지 않았습니다.');
        throw error;
      }
    },
    async lock() {
      authorizedUntil = 0;
      await dbSdk.deleteDoc(session);
    },
    async get(id, role = 'user') {
      if (role === 'rescuer') check();
      try {
        const snap = await dbSdk.getDocFromServer(ref(id));
        if (!snap.exists()) return null;
        const value = snap.data();
        return { profile: value.profile, updatedAt: value.updatedAt?.toDate().toISOString() };
      } catch (error) {
        if (error.code === 'permission-denied') throw new AccessError(role === 'user'
          ? '다른 브라우저에서 등록한 쉘터입니다. 등록한 브라우저에서 수정하거나 구조대에 초기화를 요청해 주세요.'
          : '접근 권한이 만료되었거나 코드가 변경되었습니다. 다시 인증해 주세요.');
        throw error;
      }
    },
    async save(id, profile) {
      await dbSdk.setDoc(ref(id), { ownerUid: uid, profile, updatedAt: dbSdk.serverTimestamp() });
    },
    async reset(id) { check(); await dbSdk.deleteDoc(ref(id)); },
  };
}
