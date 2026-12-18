// Firebase tiruan di memori untuk menjalankan aplikasi ASLI (public/app.html) tanpa jaringan dan tanpa akun.
// Dipakai audit tampilan (tests/audit/audit-tema.js). Data awal lewat window.__FS_AWAL = { namaKoleksi: { idDokumen: { ... } } }.
// Bukan pengganti uji aturan Firestore (itu tests/rules).
const AUTH = `
export const initializeAuth = () => window.__AUTH_DEPO || (window.__AUTH_DEPO = {});
export const getAuth = () => window.__AUTH || (window.__AUTH = { currentUser: window.__USER, languageCode: 'id' });
export const setPersistence = async () => {};
export const browserSessionPersistence = {}; export const inMemoryPersistence = {};
export const onAuthStateChanged = (a, cb) => { setTimeout(() => cb(window.__USER || null), 0); return () => {}; };
export const signOut = async () => {}; export const signInWithCustomToken = async () => ({ user: window.__USER }); export const signInWithEmailAndPassword = async (a, e) => { if (e === 'tidak-ada@dj.isl-hub.app') throw Object.assign(new Error('x'), { code: 'auth/invalid-credential' }); return { user: window.__USER }; };
export const createUserWithEmailAndPassword = async () => ({ user: window.__USER }); export const updateProfile = async () => {}; export const sendPasswordResetEmail = async () => {};
`;
const APP = `export const initializeApp = c => ({ c });`;
const FS = `
const S = () => (window.__FS = window.__FS || JSON.parse(JSON.stringify(window.__FS_AWAL || {})));
const snapDoc = (kol, id, d) => ({ id, ref: { type: 'doc', kol, id }, exists: () => d !== undefined, data: () => (d === undefined ? undefined : JSON.parse(JSON.stringify(d))) });
const snapKol = (kol, filt) => { const o = S()[kol] || {}; let ids = Object.keys(o); (filt || []).forEach(f => { if (f.t === 'where') ids = ids.filter(i => f.op === '==' ? o[i][f.f] === f.v : f.op === 'in' ? (f.v || []).includes(o[i][f.f]) : f.op === '>=' ? o[i][f.f] >= f.v : f.op === '>' ? o[i][f.f] > f.v : f.op === '<' ? o[i][f.f] < f.v : true); if (f.t === 'limit') ids = ids.slice(0, f.n); }); const docs = ids.map(i => snapDoc(kol, i, o[i])); return { docs, size: docs.length, empty: !docs.length, forEach: fn => docs.forEach(fn), docChanges: () => [] }; };
export const getFirestore = () => ({});
export const initializeFirestore = () => ({});
export const collection = (db, ...p) => ({ type: 'col', kol: p.join('/') });
export const doc = (a, ...p) => a && a.type === 'col' ? { type: 'doc', kol: a.kol, id: p[0] || ('x' + Math.random().toString(36).slice(2, 9)) } : { type: 'doc', kol: p.slice(0, -1).join('/'), id: p[p.length - 1] };
export const where = (f, op, v) => ({ t: 'where', f, op, v }); export const orderBy = () => ({ t: 'order' }); export const limit = n => ({ t: 'limit', n });
export const query = (c, ...k) => ({ ...c, filt: k });
const tunda = async kol => { const t = window.__FS_TUNDA; if (!t || t.kecuali.test(kol)) return; if (t.ms) await new Promise(r => setTimeout(r, t.ms)); if (t.gagal) throw Object.assign(new Error('jaringan'), { code: 'unavailable' }); }; // uji pemuatan lambat/gagal: window.__FS_TUNDA = { ms, gagal, kecuali: /regex/ }
export const getDocs = async q => { (window.__FS_LOG = window.__FS_LOG || []).push(q.kol); await tunda(q.kol); const h = snapKol(q.kol, q.filt); (window.__FS_BACA = window.__FS_BACA || []).push({ kol: q.kol, ids: h.docs.map(d => d.id), delta: (q.filt || []).some(f => f.f === 'diubahServer') }); return h; }; // __FS_LOG: urutan koleksi yang dibaca (uji)
export const getCountFromServer = async q => ({ data: () => ({ count: snapKol(q.kol, q.filt).size }) });
export const getDoc = async r => { if (window.__FS_TUNDA_DOK && r.kol === 'qt_quotations') await new Promise(z => setTimeout(z, window.__FS_TUNDA_DOK)); return snapDoc(r.kol, r.id, (S()[r.kol] || {})[r.id]); }; export const getDocFromServer = getDoc; // __FS_TUNDA_DOK (ms): tunda baca isi lengkap quotation (uji kerangka pemuatan)
export const arrayUnion = (...v) => ({ __au: v });
const au = (lama, d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v && v.__au ? [...(lama[k] || []), ...v.__au.filter(x => !(lama[k] || []).some(y => JSON.stringify(y) === JSON.stringify(x)))] : v]));
export const setDoc = async (r, d, o) => { const s = S(); s[r.kol] = s[r.kol] || {}; const l = s[r.kol][r.id] || {}; const dm = (a, b) => { const r = { ...a }; Object.entries(b).forEach(([k, v]) => { if (v === undefined) delete r[k]; else r[k] = v && typeof v === 'object' && !Array.isArray(v) && !v.__au ? dm(a[k] || {}, v) : v; }); return r; }; s[r.kol][r.id] = o && o.merge ? dm(l, au(l, d)) : au({}, d); };
export const addDoc = async (c, d) => { const r = doc(c); await setDoc(r, d); return r; };
export const updateDoc = async (r, d) => { const s = S(); s[r.kol] = s[r.kol] || {}; s[r.kol][r.id] = { ...(s[r.kol][r.id] || {}), ...d }; };
export const deleteDoc = async r => { const s = S(); if (s[r.kol]) delete s[r.kol][r.id]; };
export const deleteField = () => undefined; export const serverTimestamp = () => { const t = Math.max(Date.now(), (window.__FS_TS || 0) + 1); window.__FS_TS = t; return new Date(t).toISOString(); }; // menaik ketat, seperti waktu server
export class Timestamp { static now() { return new Date().toISOString(); } static fromDate(d) { return d.toISOString(); } static fromMillis(m) { return new Date(m).toISOString(); } }
export const onSnapshot = (q, cb) => { setTimeout(() => cb(q.type === 'doc' ? snapDoc(q.kol, q.id, (S()[q.kol] || {})[q.id]) : snapKol(q.kol, q.filt)), 0); return () => {}; }; // ref dokumen: snapshot dokumen
export const writeBatch = () => { const ops = []; const b = { set: (r, d, o) => { ops.push(() => setDoc(r, d, o)); return b; }, update: (r, d) => { ops.push(() => updateDoc(r, d)); return b; }, delete: r => { ops.push(() => deleteDoc(r)); return b; }, commit: async () => { for (const f of ops) await f(); } }; return b; };
export const runTransaction = async (db, fn) => fn({ get: getDoc, set: setDoc, update: updateDoc, delete: deleteDoc });
`;
const ST = `
export const getStorage = () => ({}); export const ref = (s, p) => ({ p });
export const uploadBytes = async () => ({}); export const uploadString = async () => ({}); export const deleteObject = async () => {};
export const getDownloadURL = async () => 'data:image/gif;base64,R0lGODlhAQABAAAAACw='; export const getBytes = async () => new ArrayBuffer(0);
`;
const FN = `export const getFunctions = () => ({}); export const httpsCallable = (_, n) => async (d) => { const f = globalThis.__FN && globalThis.__FN[n]; return { data: (typeof f === 'function' ? await f(d) : f) || {} }; };`;
const MODUL = { 'firebase-functions': FN, 'firebase-app': APP, 'firebase-auth': AUTH, 'firebase-firestore': FS, 'firebase-storage': ST };

// Pasang ke sebuah halaman Playwright: berkas aplikasi dari folder public/ di origin http://isl.test, modul Firebase diganti tiruan.
async function pasang(page, publicDir, { email = 'codcodan1@gmail.com', awal = {}, nama = 'Ega', bahasa = 'id' } = {}) {
  const fs = require('fs'), path = require('path');
  const tipe = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.webp': 'image/webp' };
  await page.addInitScript(b => { try { localStorage.setItem('isl-bahasa', b); } catch (e) {} }, bahasa); // Chromium headless berlocale en-US: uji memakai id kecuali diminta
  await page.addInitScript(({ email, awal, nama }) => {
    window.__USER = { uid: 'u-' + email.split('@')[0], email, displayName: nama, metadata: { lastLoginAt: String(Date.now()) }, getIdToken: async () => 'x' };
    window.__FS_AWAL = awal;
  }, { email, awal, nama });
  await page.route('https://www.gstatic.com/firebasejs/**', r => { const m = /firebasejs\/[\d.]+\/([\w-]+)\.js/.exec(r.request().url()); r.fulfill({ status: 200, contentType: 'text/javascript', body: MODUL[m && m[1]] || 'export {}' }); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('http://isl.test/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    const f = path.join(publicDir, p);
    if (!f.startsWith(publicDir) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, contentType: tipe[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
}
module.exports = { pasang };
