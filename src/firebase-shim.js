/*
 * Uzun Eşek - Firebase köprüsü
 *
 * Oyun, puan tablosu ve 2 kişilik oda için `window.claude.use('db' | 'user' | 'room')`
 * arayüzünü kullanıyor. Uygulama sürümünde bu dosya aynı arayüzü Firebase ile sağlar,
 * böylece oyunun kodu hiç değişmeden hem web'de hem telefonda çalışır.
 *
 *  - Giriş: Firebase Anonymous Auth (kullanıcıdan hesap istenmez)
 *  - App Check: istekler gerçek uygulamadan geldiğini kanıtlar (iPhone: DeviceCheck, Android: Play Integrity)
 *  - Puan tablosu: Cloud Firestore, "scores/{uid}" belgeleri
 *  - Bildirimler: Cloud Firestore, "reports" koleksiyonu (sadece yazılabilir)
 *  - Oda modu: Realtime Database, "rooms/{oda}/peers/{uid}" (bağlantı kopunca otomatik silinir)
 */
import { initializeApp } from 'firebase/app';
import { initializeAppCheck, CustomProvider } from 'firebase/app-check';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore, collection, query, where, orderBy, limit, onSnapshot,
  doc, getDoc, setDoc, deleteDoc, addDoc, serverTimestamp
} from 'firebase/firestore';
import {
  getDatabase, ref, child, set, remove, onValue, onDisconnect,
  serverTimestamp as rtdbNow
} from 'firebase/database';

const cfg = window.FIREBASE_CONFIG;
const configured = cfg && typeof cfg.apiKey === 'string' && cfg.apiKey && !cfg.apiKey.startsWith('BURAYA');

if (configured) {
  const app = initializeApp(cfg);
  /* App Check: jetonu telefonun kendi doğrulama servisi üretir (plugins/uzunesek-appcheck), web SDK'sı her isteğe ekler.
     Auth'tan önce başlatılmalı; Firebase'de App Check "Enforce" edilince yalnız gerçek uygulama erişebilir. */
  const plat = Capacitor.getPlatform();
  const nativeAppId = plat === 'ios' ? cfg.iosAppId : plat === 'android' ? cfg.androidAppId : '';
  if (nativeAppId) {
    const AzAppCheck = registerPlugin('AzAppCheck');
    const opts = { iosAppId: cfg.iosAppId || '', androidAppId: cfg.androidAppId || '', apiKey: cfg.apiKey, projectId: cfg.projectId, gcmSenderId: cfg.messagingSenderId };
    try {
      initializeAppCheck(app, {
        provider: new CustomProvider({
          getToken: async () => {
            const r = await AzAppCheck.getToken(opts);
            return { token: r.token, expireTimeMillis: Number(r.expireTimeMillis) };
          }
        }),
        isTokenAutoRefreshEnabled: true
      });
    } catch (e) { /* App Check başlatılamazsa oyun yine açılır; Firebase zorunlu tutuyorsa çevrimiçi kısımlar çalışmaz */ }
  }
  /* iOS WebView'da getAuth() takılabildiği için oturum açma yönlendirmesi olmadan, doğrudan kalıcı depolamayla başlatılır */
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence] });
  const fs = getFirestore(app);
  let rtdb = null;
  const getRtdb = () => (rtdb ||= getDatabase(app));

  /* Anonim giriş: ilk açılışta bir kez yapılır, sonra cihazda hatırlanır. */
  const ready = new Promise(resolve => {
    let done = false;
    const finish = u => { if (!done) { done = true; resolve(u); } };
    onAuthStateChanged(auth, u => { if (u) finish(u); });
    signInAnonymously(auth).catch(() => finish(null));
    setTimeout(() => finish(auth.currentUser || null), 12000);
  });

  const wrapSnap = snap => ({
    docs: snap.docs.map(d => ({ id: d.id, data: () => d.data() })),
    metadata: { fromCache: snap.metadata.fromCache }
  });

  /* Oyunun kullandığı küçük sorgu zinciri: collection().where().orderBy().limit().onSnapshot() */
  const makeQuery = (name, parts = []) => ({
    where: (f, op, v) => makeQuery(name, [...parts, where(f, op, v)]),
    orderBy: (f, dir) => makeQuery(name, [...parts, orderBy(f, dir)]),
    limit: n => makeQuery(name, [...parts, limit(n)]),
    onSnapshot: (next, err) => onSnapshot(query(collection(fs, name), ...parts), s => next(wrapSnap(s)), e => err && err(e))
  });

  const makeDoc = path => {
    const r = doc(fs, path);
    return {
      get: async () => { const d = await getDoc(r); return { exists: d.exists(), data: () => d.data() }; },
      set: v => setDoc(r, v),
      delete: () => deleteDoc(r)
    };
  };

  const dbApi = uid => ({
    collection: name => makeQuery(name),
    doc: makeDoc,
    report: (target, name) => addDoc(collection(fs, 'reports'), {
      target: String(target).slice(0, 127),
      name: String(name || '').slice(0, 16),
      by: uid,
      at: serverTimestamp()
    })
  });

  const userApi = uid => ({ id: async () => uid, can: async () => true });

  /* Oda: her oyuncu kendi kaydını yazar, diğerlerini dinler. */
  const roomApi = uid => ({
    join: async name => {
      const db = getRtdb();
      const peers = ref(db, 'rooms/' + name + '/peers');
      const me = child(peers, uid);
      const disc = onDisconnect(me);
      await disc.remove();
      const unsubs = [];
      return {
        presence: obj => set(me, { p: JSON.stringify(obj), t: rtdbNow() }),
        onPeers: (cb, err) => {
          const off = onValue(peers, snap => {
            const v = snap.val() || {};
            const list = Object.entries(v).filter(([k]) => k !== uid).map(([k, x]) => {
              let p = null;
              try { p = JSON.parse(x && x.p); } catch (e) { p = null; }
              return { peer: k, sameTab: false, presence: p };
            });
            cb({ peers: list });
          }, e => err && err(e));
          unsubs.push(off);
          return off;
        },
        leave: async () => {
          unsubs.forEach(f => { try { f(); } catch (e) {} });
          try { await disc.cancel(); } catch (e) {}
          await remove(me);
        }
      };
    }
  });

  window.claude = {
    use: async cap => {
      const u = await ready;
      if (!u) return null;
      if (cap === 'db') return dbApi(u.uid);
      if (cap === 'user') return userApi(u.uid);
      if (cap === 'room') return roomApi(u.uid);
      return null;
    }
  };
}
