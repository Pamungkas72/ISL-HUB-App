/* ==========================================================================
   FORMULIR PENAWARAN PER LINI (format yang disepakati Ega, 19–20 Oktober 2026)
   Dipakai di editor quotation (app-core.js) sebagai pengganti tabel "Layanan dan harga"
   untuk quotation yang dibuat dari format lini.

   Tiga lapis, supaya aturan bisa diubah tanpa merombak tampilan:
   1. KONFIGURASI   : daftar lini, kolom, blok, layanan bawaan, S&K bawaan (data murni).
   2. MESIN         : satu mesin per bentuk formulir (tabel, pilih layanan, sewa container,
                      trucking, gudang, open yard, freight forwarding). Tiap mesin mengubah
                      isian menjadi: tampilan input, baris quotation (untuk margin, rate
                      disetujui, laporan), dan blok dokumen PDF.
   3. JEMBATAN      : fungsi yang dipanggil app-core.js (render, sinkron, blok dokumen,
                      syarat, validasi) dan penyimpanan katalog layanan (Firestore).
   ========================================================================== */
(() => {
'use strict';
const FL = window.ISLFL = { versi: 1, katalog: [] };
const UI = { tambah: null, addTipe: false, langkah: 1, ccTambah: null, buka: new Set([0]), ket: new Set(), minBuka: null, kelasAktif: null, bodyAktif: null, dsbPanel: null, barisAktif: null, ubahNamaDsb: false, trl: null, truk: null };  /* keadaan tampilan sementara (tidak disimpan) */

/* ============================ UTIL ============================ */
const C = () => window.__islCU || {};
const QT = () => window.__qt || {};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ada = v => v !== null && v !== undefined && v !== '' && !(typeof v === 'number' && isNaN(v));
const fmt = (n, d = 2) => ada(n) ? Number(n).toLocaleString('id-ID', { maximumFractionDigits: d }) : '';
const fmtRp = n => ada(n) ? 'Rp' + Math.round(n).toLocaleString('id-ID') : '—';
const angkaDok = n => Math.round(Number(n) || 0).toLocaleString('id-ID');
/* angka dari teks: menerima 1.250.000 / 1250000 / 4,5 / 4.5 / Rp 1.000 */
function num(v) {
  if (v === null || v === undefined) return null; if (typeof v === 'number') return isNaN(v) ? null : v;
  let s = String(v).trim().replace(/^(rp\.?|idr)\s*/i, '').replace(/\s+/g, ''); if (!s) return null;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.');
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  const n = Number(s.replace(/[^\d.-]/g, '')); return isNaN(n) ? null : n;
}
const bulat1000 = n => window.ISLHargaStandar.bulat(n); /* Rp1.000, satu sumber di harga-standar.js */
const normT = s => String(s || '').toLowerCase().replace(/²/g, '2').replace(/[^a-z0-9]+/g, ' ').trim();
const uidF = p => (p || 'f') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = o => JSON.parse(JSON.stringify(o));
const huruf = i => String.fromCharCode(65 + i);
const tanpaHuruf = s => String(s || '').replace(/^[A-Z]\.\s*/, '');
/* modal dan margin hanya untuk akun master. Form lain hanya melihat rekomendasi harga jual. */
const lihatInt = () => { if (!(window.__ISL && window.__ISL.master)) return false; const Q = QT()._Q; return !Q || Q.lihatInt !== false; };
/* rekomendasi harga jual = modal + target persentase lini bisnis */
/* rekomendasi harga jual = modal + target lini, atau saran MR bila ada. Bila ada quotation disetujui customer dengan harga lebih tinggi untuk layanan yang sama, harga itu yang dipakai. */
const rekomendasiJual = (modal, liniKey, nama = null, saran = null) => { const dasar = ada(saran) ? Number(saran) : (ada(modal) ? bulat1000(modal * (1 + targetLini(liniKey) / 100)) : null); const t = nama && QT()._jualSetujui ? QT()._jualSetujui(liniKey, nama) : null; if (!ada(t)) return dasar; return ada(dasar) ? Math.max(dasar, t) : t; };
const rekomendasiHtml = (modal, liniKey, nama = null) => { const v = rekomendasiJual(modal, liniKey, nama); if (!ada(v)) return `<div class="fl-int" data-flo hidden></div>`; const t = nama && QT()._jualSetujui ? QT()._jualSetujui(liniKey, nama) : null; return `<div class="fl-int" data-flo>Rekomendasi harga jual ${fmtRp(v)}${ada(t) && t >= v ? ' · tarif quotation disetujui customer' : ''}</div>`; };
const bisaEdit = () => (C().bisaEdit ? C().bisaEdit() : true);
/* Katalog layanan (layanan_tambahan) dan tipe body hanya bisa disimpan pemilik dan admin (aturan Firestore). Sales tetap mengisi baris penawaran. */
const bisaKatalog = () => !!(window.__ISL && (window.__ISL.master || window.__ISL.admin));
const toast = (m, j) => C().toast ? C().toast(m, j) : console.log(m);
const hariIni = () => (window.__ISL && window.__ISL.hariIni ? window.__ISL.hariIni() : new Date().toISOString().slice(0, 10));
const tambahHari = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const margin = (jual, modal) => (ada(jual) && ada(modal) && modal > 0) ? (jual - modal) / modal * 100 : null;
const fmtPct = p => p === null ? '—' : (Math.round(p * 10) / 10).toLocaleString('id-ID') + '%';
const targetLini = k => { try { const t = C().targetLini ? C().targetLini(k) : null; return ada(t) ? Number(t) : window.ISLHargaStandar.markupBawaan(k); } catch (e) { return window.ISLHargaStandar.markupBawaan(k); } };

/* modal referensi dari Master Rate: yang tertinggi di antara tarif aktif yang cocok (nama layanan, ukuran) */
/* nama layanan cocok bila sama, saling diawali, atau semua kata penting salah satunya ada di yang lain ("Storage Container Dry" ~ "Storage Dry 20ft") */
const kataNama = s => normT(s).split(' ').filter(w => w && !['container', 'kontainer', 'cont', 'ft', 'feet', '20', '40', '20ft', '40ft'].includes(w));
const cocokN = (x, kx, y, ky) => {
  if (!x || !y) return false;
  if (x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ')) return true;
  if (!kx.length || !ky.length) return false;
  return kx.every(w => ky.includes(w)) || ky.every(w => kx.includes(w));
};
/* ukuran dibandingkan lewat angkanya ("20ft", "20 ft", "20'" sama); bila tarif tidak punya dimensi ukuran, dibaca dari namanya */
const angkaUkuran = s => { const m = String(s || '').match(/\b(20|40|45)\b/) || String(s || '').match(/(20|40|45)/); return m ? m[1] : ''; };
/* label pencocokan tarif: nama layanan + nama zona/lokasi dari dimensi (Trailer menyimpan tujuan sebagai id zona) */
/* Peta id lokasi -> nama dibuat sekali per data referensi, bukan per tarif per ketukan (form Depo terasa delay saat mengetik). */
const PETA_REF = new WeakMap(), NORM_TARIF = new WeakMap();
function petaRef(mr) {
  const ref = (mr && mr.ref) || {}; let m = PETA_REF.get(ref);
  if (!m) { m = new Map(); [...(ref.zona || []), ...(ref.lokasiDistribusi || []), ...(ref.depo || []), ...(ref.warehouse || []), ...(ref.openYard || [])].forEach(z => { if (z && !m.has(z.id)) m.set(z.id, z.nama || ''); }); PETA_REF.set(ref, m); }
  return m;
}
function labelTarif(t, mr) {
  const p = petaRef(mr), d = t.dimensi || {}, nm = id => (id && p.get(id)) || '';
  return [t.layananNama || t.layanan, nm(d.tujuan), nm(d.asal), nm(d.lokasi)].filter(Boolean).join(' ');
}
/* label tarif yang sudah dinormalisasi, dihitung ulang hanya bila labelnya berubah */
function normTarif(t, mr) { const l = labelTarif(t, mr); let n = NORM_TARIF.get(t); if (!n || n.l !== l) { n = { l, x: normT(l), k: kataNama(l) }; NORM_TARIF.set(t, n); } return n; }
/* hasil pencocokan disimpan selama satu putaran kode saja (satu ketukan memanggilnya puluhan kali), lalu dibuang */
let MEMO_COCOK = null;
function tarifCocokMR(liniKey, nama, dim = {}) {
  const kM = liniKey + '|' + nama + '|' + JSON.stringify(dim);
  if (MEMO_COCOK && MEMO_COCOK.has(kM)) return MEMO_COCOK.get(kM);
  const h = cocokMRHitung(liniKey, nama, dim);
  if (!MEMO_COCOK) { MEMO_COCOK = new Map(); Promise.resolve().then(() => { MEMO_COCOK = null; }); }
  MEMO_COCOK.set(kM, h); return h;
}
function cocokMRHitung(liniKey, nama, dim) {
  const mr = C().MR ? C().MR() : null; if (!mr || !mr.tarif) return [];
  const y = normT(nama), ky = kataNama(nama); if (!y) return [];
  const vNon = new Set((mr.vendor || []).filter(v => v.aktif === false || v.mitra).map(v => v.id));
  return mr.tarif.filter(t => t.liniBisnisId === liniKey && t.aktif !== false && !vNon.has(t.vendorId) && (t.mataUang || 'IDR') === 'IDR' && (!C().tarifBerlaku || C().tarifBerlaku(t))).filter(t => {
    const n = normTarif(t, mr); if (!cocokN(n.x, n.k, y, ky)) return false;
    return Object.entries(dim).every(([k, v]) => {
      if (!ada(v)) return true;
      if (k === 'ukuran') { const u = angkaUkuran(v), tu = t.dimensi && t.dimensi.ukuran !== undefined ? angkaUkuran(t.dimensi.ukuran) : angkaUkuran(t.layananNama || t.layanan); return !u || !tu || u === tu; }
      return !t.dimensi || t.dimensi[k] === undefined || normT(t.dimensi[k]) === normT(v);
    });
  });
}
function modalMR(liniKey, nama, dim = {}) {
  const cocok = tarifCocokMR(liniKey, nama, dim).filter(t => ada(t.modal));
  if (!cocok.length) return null; return Math.max(...cocok.map(t => Number(t.modal)));
}
/* saran harga jual = harga jual standar layanan (Master Rate › Lini Bisnis); null bila belum diisi (lalu modal x markup lini).
   Akun tanpa modal (sales) tanpa standar memakai batas harga aman tertinggi (hargaMin, rumus sama dengan modal x markup). */
function standarMR(liniKey, nama, dim = {}) {
  const H = window.ISLHargaStandar, peta = C().petaStandar ? C().petaStandar() : new Map();
  const std = tarifCocokMR(liniKey, nama, dim).map(t => peta.get(H.kunci(t))).filter(v => v > 0);
  return std.length ? Math.max(...std) : null;
}
function saranMR(liniKey, nama, dim = {}) {
  const sd = standarMR(liniKey, nama, dim); if (sd) return sd;
  const cocok = tarifCocokMR(liniKey, nama, dim);
  return cocok.some(t => ada(t.modal)) ? null : window.ISLHargaStandar.otomatis(cocok, 0, false);
}
/* Tarif minimum (lini yang cfg.tarifMinimum, mis. Depo) = modal tertinggi di Master Rate + markup lini, dibulatkan ke atas Rp1.000.
   Akun sales tidak menerima modal; untuk mereka dipakai batas harga aman (hargaMin) yang dihitung dari modal dan markup yang sama. Hanya penanda, tidak pernah memblokir. */
const masterAkun = () => !!(window.__ISL && window.__ISL.master);
/* kunci pengaturan tarif minimum: nama layanan + ukuran, tanpa titik supaya aman sebagai nama field Firestore */
const kunciMin = (nama, dim) => normT(nama).replace(/ /g, '_') + '_' + angkaUkuran(dim && dim.ukuran) + (dim && dim.kunci ? '_' + dim.kunci.replace(/ /g, '_') : '');
const nilaiMin = t => ada(t.modal) ? bulat1000(Number(t.modal) * (1 + targetLini(t.liniBisnisId) / 100)) : (ada(t.hargaMin) && Number(t.hargaMin) > 0 ? Number(t.hargaMin) : null);
/* nilai minimum tiap vendor di Master Rate untuk layanan dan ukuran ini, tertinggi di atas (satu baris per vendor) */
function minKandidat(liniKey, nama, dim = {}) {
  const mr = C().MR ? C().MR() : null, per = new Map();
  tarifCocokMR(liniKey, nama, dim).forEach(t => { const n = nilaiMin(t); if (!ada(n)) return; const v = mr && (mr.vendor || []).find(x => x.id === t.vendorId), nm = v ? (v.nama || v.namaLengkap || '') : ''; if (!per.has(t.vendorId) || per.get(t.vendorId).min < n) per.set(t.vendorId, { min: n, vendor: nm }); });
  return [...per.values()].sort((x, y) => y.min - x.min);
}
/* nilai yang diatur master (berlaku untuk semua akun); null bila belum diatur */
const minAtur = (liniKey, nama, dim) => { const f = C().tarifMinAtur, v = f ? f(liniKey, kunciMin(nama, dim)) : null; return ada(v) && Number(v) > 0 ? Number(v) : null; };
function tarifMinimumInfo(liniKey, nama, dim = {}) {
  const ov = minAtur(liniKey, nama, dim); if (ov) return { min: ov, vendor: '', atur: true };
  const k = minKandidat(liniKey, nama, dim); return k.length ? { min: k[0].min, vendor: k[0].vendor } : null;
}
function tarifMinimum(liniKey, nama, dim = {}) { const i = tarifMinimumInfo(liniKey, nama, dim); return i ? i.min : null; }
/* harga jual rekomendasi template lini (cfg.rekAwal, dari tim) dan perubahan master (PENG.rekJual): kunci sama dengan tarif minimum (nama layanan + ukuran) */
const rekAtur = (liniKey, nama, dim) => { const f = C().rekJualAtur, v = f ? f(liniKey, kunciMin(nama, dim)) : null; return ada(v) && Number(v) > 0 ? Number(v) : null; };
const rekTemplate = (cfg, sp) => { const o = rekAtur(cfg.liniKey, sp.nama, sp.dim); if (o) return o; const d = (cfg.rekAwal || {})[kunciMin(sp.nama, sp.dim)]; return ada(d) && Number(d) > 0 ? Number(d) : null; };
/* rekomendasi harga jual sel tabel (lini yang punya cfg.rekAwal): harga jual standar layanan menang, lalu angka template (atau ubahan master), lalu modal + markup; bila ada harga yang pernah disetujui customer, yang lebih tinggi dipakai */
function rekSel(cfg, sp) {
  if (!cfg.rekAwal) return null;
  const sd = standarMR(cfg.liniKey, sp.nama, sp.dim); if (sd) return bulat1000(sd); /* urutan: harga standar layanan > template Depo (ubahan master, lalu bawaan tim) > otomatis modal x markup */
  const t = rekTemplate(cfg, sp), v = rekomendasiJual(t === null ? modalMR(cfg.liniKey, sp.nama, sp.dim) : null, cfg.liniKey, sp.nama, t !== null ? t : saranMR(cfg.liniKey, sp.nama, sp.dim));
  return ada(v) && Number(v) > 0 ? bulat1000(Number(v)) : null;
}
/* harga otomatis (lini dengan rekomendasi bawaan, kini Depo): sel harga yang tidak pernah diisi memakai rekomendasi; angka 0 yang diketik berarti tidak ditawarkan */
/* kolom harga kosong menampilkan rekomendasi sebagai bayangan abu-abu (placeholder) dan memakainya otomatis */
const ghostRek = (cfg, b, r, k) => { const rk = rekOtomatis(cfg, b, r, k); return { ph: rk ? fmt(rk) : '0', at: [attrRendah(cfg, b, r, k), rk ? 'data-ghost="1"' : ''].filter(Boolean).join(' ') }; };
const tanpaIsi = v => v === '' || v === undefined || v === null;
const rekOtomatis = (cfg, b, r, k) => { if (!cfg.rekAwal || !tanpaIsi(r[k.k])) return null; const sp = minSpek(cfg, b, r, k); return sp ? rekSel(cfg, sp) : null; };
const barisEf = (cfg, b, r) => cfg.rekAwal ? { ...r, ...Object.fromEntries(b.kolom.filter(k => k.num).map(k => [k.k, rekOtomatis(cfg, b, r, k) ?? r[k.k]])) } : r;
/* apa yang dicocokkan ke Master Rate untuk satu sel harga: bawaan nama layanan (uraian) + ukuran; lini lain memberi cfg.minSpek (null = sel ini tanpa tarif minimum) */
const minSpek = (cfg, b, r, k) => cfg.minSpek ? cfg.minSpek(b, r, k) : { nama: r.uraian, dim: dimUkuran(b, k) };
/* tarif minimum aktif untuk lini ini: dukungan formulirnya (cfg.tarifMinimum) dan saklar di Pengaturan lini */
const minAktifCfg = cfg => !!cfg.tarifMinimum && (C().tarifMinAktif ? C().tarifMinAktif(cfg.liniKey) : true);
const dimUkuran = (b, k) => b.kolom.some(z => z.k === 'h40') ? { ukuran: k.k === 'h40' ? '40ft' : '20ft' } : {};
/* harga yang diketik di bawah tarif minimum: nominal dan kotaknya diberi warna merah (atribut data-rendah) */
const dibawahMin = (cfg, b, r, k) => { if (!minAktifCfg(cfg)) return false; const sp = minSpek(cfg, b, r, k); if (!sp) return false; const mn = tarifMinimum(cfg.liniKey, sp.nama, sp.dim), v = num(barisEf(cfg, b, r)[k.k]); return ada(mn) && ada(v) && v > 0 && v < mn; };
const attrRendah = (cfg, b, r, k) => dibawahMin(cfg, b, r, k) ? 'data-rendah="1"' : '';
/* kotak internal di bawah harga: modal referensi + margin (tidak pernah masuk PDF) */
function htmlInt(jual, modal, liniKey, label = 'Modal', nama = null) {
  if (!lihatInt()) return rekomendasiHtml(modal, liniKey, nama);
  if (!ada(modal)) return `<div class="fl-int" data-flo hidden></div>`;
  const m = margin(jual, modal), rendah = m !== null && m < targetLini(liniKey);
  return `<div class="fl-int ${rendah ? 'is-rendah' : ''}" data-flo>${label} ${fmtRp(modal)}${m !== null ? ` · margin ${fmtPct(m)}${rendah ? ' (di bawah target)' : ''}` : ''}</div>`;
}
/* kolom angka: teks bebas, ditampilkan bertitik ribuan */
/* isian uang ditandai data-rp: "Rp" samar di kiri (CSS) + ribuan langsung (ribuan.js). Bukan uang: luas, ukuran, jumlah, hari, bulan, batas; item FF bermata uang asing ditandai di pemanggilnya */
const BUKAN_UANG = /^(luas|luasSewa|minLuas|masa|tj|tr|deposit|depBln|rp|rl|rt|rpal|rkont|spek\.luas|info\.\w+)$|\.qty$/;
const inpAngka = (path, v, ph = '0', extra = '') => `<input class="fl-n" data-fl="${esc(path)}" data-fn="1"${BUKAN_UANG.test(path) || /data-asing/.test(extra) ? '' : ' data-rp'} inputmode="decimal" value="${esc(fmt(v))}" placeholder="${esc(ph)}" autocomplete="off" ${extra}>`;
const inpTeks = (path, v, ph = '', extra = '') => `<input data-fl="${esc(path)}" value="${esc(v ?? '')}" placeholder="${esc(ph)}" autocomplete="off" ${extra}>`;
const pilihan = (path, opsi, v) => `<select data-fl="${esc(path)}">${opsi.map(o => { const [val, lab] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(lab)}</option>`; }).join('')}</select>`;
const datalist = (id, opsi) => `<datalist id="${esc(id)}">${opsi.map(o => `<option value="${esc(o)}">`).join('')}</datalist>`;
function getPath(o, p) { return String(p).split('.').reduce((a, k) => (a == null ? undefined : a[k]), o); }
function setPath(o, p, v) { const ks = String(p).split('.'); let t = o; ks.slice(0, -1).forEach((k, i) => { if (t[k] == null || typeof t[k] !== 'object') t[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; t = t[k]; }); t[ks[ks.length - 1]] = v; }
const satuDua = s => String(s || '').split(/\r?\n/).map(x => x.replace(/^\s*(\d+[.)]|[-•]|\*(?=\s))\s*/, '').trim()).filter(Boolean);

/* ============================ KATALOG LAYANAN TAMBAHAN (Firestore: layanan_tambahan) ============================ */
/* dokumen: { id, lini, grup, ...isi, dibuat, oleh }. Disimpan lewat lapisan penyimpanan yang sama (tulis -> baca ulang -> cocokkan). */
FL.muatKatalog = arr => { FL.katalog = Array.isArray(arr) ? arr.map(x => ({ ...x })) : []; };
const katalogHapusBoleh = () => !!(window.__ISL && window.__ISL.master); // hapus katalog hanya master (aturan Firestore)
const katalogLini = (lini, grup) => FL.katalog.filter(k => k.lini === lini && (grup === undefined || k.grup === grup)).sort((a, b) => (a.dibuat || 0) - (b.dibuat || 0));
async function simpanKatalog(item) {
  const c = C(); if (!c.tulisDB) throw new Error('Penyimpanan belum siap.');
  if (!(window.__ISL && (window.__ISL.master || window.__ISL.admin))) throw new Error('Katalog hanya bisa diubah akun master atau admin. Barisnya tetap tersimpan di quotation ini.');
  const doc = { id: uidF('lt'), ...item, dibuat: Date.now(), oleh: (window.__ISL && window.__ISL.email) || '' };
  await c.tulisDB(() => { FL.katalog.push(doc); }, () => FL.katalog.some(x => x.id === doc.id));
  return doc;
}
async function hapusKatalog(id) {
  const c = C(); if (!c.tulisDB) throw new Error('Penyimpanan belum siap.');
  if (!(window.__ISL && window.__ISL.master)) throw new Error('Katalog hanya bisa diubah akun master.');
  await c.tulisDB(() => { FL.katalog = FL.katalog.filter(x => x.id !== id); }, () => !FL.katalog.some(x => x.id === id));
}

/* Terjemahan English butir bawaan di atas (urutan sama). Dipakai saat dokumen berbahasa Inggris; butir yang teksnya diubah user tanpa isian English diterjemahkan otomatis. */
FL.TNC_LINI_EN = {
  depo: ['Rates exclude VAT and other applicable taxes; these are charged in accordance with prevailing regulations.', 'Prices may change if there are changes in vendor tariffs, fuel prices (BBM), or government policy.', 'Depot address: Jl. Raya Sulawesi No. 01, Tj. Priok, Jakarta. Strategically located near Tanjung Priok Port and monitored by CCTV 24 hours.', 'The depot gate (container in/out access) is open 24 hours, 24/7. Stripping / stuffing activities follow the operating hours in the next item.', 'Stripping / stuffing operating hours: Monday – Friday 08:00 – 17:00 (one shift), Saturday 08:00 – 12:00.', 'Overtime charge per shift: Rp 3,500,000 (includes 2.5-ton forklift).', 'Forklift above 2.5 tons: charge is confirmed before the activity, as it is charged by a third party.', 'All damage or loss of containers during the storage period is fully the responsibility of PT. Indo Sukses Logistik.', 'Payment terms: service fees are payable {topLayanan} days after the invoice and proof of service are received. Payment is made only by bank transfer to: Bank Mandiri, Account No. 120-001117384-1, a.n. PT Indo Sukses Logistik.', 'Late payments will incur a penalty of {dendaBulan}% per month of the invoiced amount.'],
  trucking_trailer: [],   /* S&K Trailer: SYARAT_TRAILER_EN di app-core */
  distribusi_kecil: ['Rates are per trip.', 'Long variants (CDE long and CDD long) are IDR 300,000 to IDR 500,000 higher than the standard rate and are billed upon the customer’s request.', 'Delivery documents (DO, POD) are provided by PT Indo Sukses Logistik.', 'Waiting time exceeding 4 hours will be subject to additional charges.'],
  sewa_unit: [],   /* S&K Sewa Unit seluruhnya dari LINI.sewa_unit.tnc (suSyarat) */
  customs_clearance: ['Price excludes trucking costs.', 'Charges from relevant authorities (liner charges, packing, demurrage, detention, cleaning, LOLO, mechanic, storage, CFS, DOC, overtime, and the like) are billed cost-to-cost according to official receipts.', 'Additional charges will be confirmed in advance.', 'Marine insurance premium is billed according to the invoice value if required.'],
  gudang_plb: ['The revenue ton basis is the greater of weight (tons) and volume (m3).', 'Monthly storage is charged per multiple of 30 days.', 'Services follow the regulations of the Bonded Logistics Center.'],
  sewa_container_empty: ['The daily rate is calculated from the time the container leaves the depot and applies for the next 24 hours.', 'Return delay tolerance is 2 hours.', 'The container is handed over in clean condition at the start of the rental.', 'Daily and weekly rentals exclude LOLO. Monthly rentals include LOLO.'],
  warehouse_dry: ['Prices above exclude VAT.', 'Notice of goods order information must be given no later than D-3 before the goods enter the warehouse.', 'Prices may change following changes in vendor rates, fuel, PLN electricity, or government policy.', 'Storage is charged for a minimum of 5 days. If goods are stored for less than 5 days, the charge for 5 days still applies.', 'The standard pallet size is 1 m x 1.2 m x 1 m or 600 kg.', 'Warehouse storage is charged based on the number of pallets/tonnage/CBM and the goods in and handling in/out activity during the current month.', 'Handling in and handling out are charged once at the start of the activity, based on actual pallets or revenue tons of the goods.', 'Warehouse operating hours are Monday to Friday 08:30 – 16:30 and Saturday 09:00 – 14:30, and stripping/stuffing activities follow these hours.', 'Operational activities outside operating hours are charged overtime of Rp350,000/hour.', 'PT Indo Sukses Logistik (ISL) is not responsible for the quality, contents, and nature of the goods stored in the warehouse.', 'Cash payment must be made before the goods are released, and notice of the release schedule must be given no later than D-1 before the goods are released.', 'Payment is made only by bank transfer to: Bank Mandiri, Account No. 120-001117384-1, a.n. PT Indo Sukses Logistik.'],
  warehouse_frozen: ['Prices above exclude VAT.', 'Notice of goods order information must be given no later than D-3 before the goods enter the warehouse.', 'Prices may change following changes in vendor rates, fuel, PLN electricity, or government policy.', 'Storage is charged for a minimum of 5 days. If goods are stored for less than 5 days, the charge for 5 days still applies.', 'The standard pallet size is 1 m x 1.2 m x 1 m or 600 kg.', 'Maximum storage temperature is -22°C.', 'Warehouse storage is charged based on the number of pallets/tonnage/CBM and the goods in and handling in/out activity during the current month.', 'Handling in and handling out are charged once at the start of the activity, based on actual pallets or revenue tons of the goods.', 'Warehouse operating hours are Monday to Friday 08:30 – 16:30 and Saturday 09:00 – 14:30, and stripping/stuffing activities follow these hours.', 'Operational activities outside operating hours are charged overtime of Rp350,000/hour.', 'PT Indo Sukses Logistik (ISL) is not responsible for the quality, contents, and nature of the goods stored in the warehouse.', 'Cash payment must be made before the goods are released, and notice of the release schedule must be given no later than D-1 before the goods are released.', 'Payment is made only by bank transfer to: Bank Mandiri, Account No. 120-001117384-1, a.n. PT Indo Sukses Logistik.'],
  open_yard: ['Prices exclude VAT and other taxes in accordance with applicable regulations.', 'Rent is paid in advance for the payment period stated in this quotation. Invoices are due 14 days after issuance.', 'The security deposit is refunded after the rental period ends, less any damage to the land or outstanding amounts.', 'Electricity, water, and other service charges are billed according to usage or actual cost.', 'Payment delays of more than 14 days may result in access to the land being suspended until the arrears are settled.', 'Early termination of the rental period must be requested in writing 30 days in advance. Rent and deposit already paid are non-refundable.', 'Additional rental area may be requested and is subject to land availability and the agreed rate.', 'The land is rented exclusively to the Lessee and may only be used for storing containers and non-hazardous goods.', 'The land is returned in clean condition when the rental period ends.', 'Goods and containers on the land are the Lessee’s responsibility, including their insurance.', 'The Lessee may access the land 24 hours a day in accordance with the site’s security procedures.', 'This quotation is valid for 14 days from the date of the letter.']
};
/* ============================ S&K BAWAAN PER LINI (data awal, dimuat sekali ke Pengaturan dokumen) ============================ */
FL.TNC_LINI = {
  depo: ['Tarif belum termasuk PPN dan pajak lain yang timbul; dikenakan sesuai ketentuan yang berlaku.', 'Perubahan harga dapat terjadi apabila terdapat perubahan tarif vendor, BBM, atau kebijakan pemerintah.', 'Alamat depo: Jl. Raya Sulawesi No. 01, Tj. Priok, Jakarta. Lokasi strategis dekat Pelabuhan Tanjung Priok dan dipantau CCTV 24 jam.', 'Gate depo (akses keluar masuk kontainer) buka 24 jam, 24/7. Kegiatan stripping / stuffing mengikuti jam operasional pada butir berikut.', 'Jam operasional (stripping / stuffing): Senin – Jumat 08:00 – 17:00 (one shift), Sabtu 08:00 – 12:00.', 'Overtime charge per shift: Rp 3.500.000 (include forklift 2,5 ton).', 'Forklift di atas 2,5 ton: charge dikonfirmasi terlebih dahulu sebelum kegiatan, karena dikenakan oleh pihak ketiga.', 'Segala kerusakan atau kehilangan kontainer selama masa penyimpanan sepenuhnya menjadi tanggung jawab PT. Indo Sukses Logistik.', 'Ketentuan pembayaran: biaya layanan dibayarkan {topLayanan} hari setelah invoice dan bukti kegiatan diterima. Pembayaran hanya dilakukan melalui transfer ke: Bank Mandiri, Account No. 120-001117384-1, a.n PT Indo Sukses Logistik.', 'Keterlambatan pembayaran dikenakan denda sebesar {dendaBulan}% per bulan dari nilai invoice tagihan.'],
  trucking_trailer: [],   /* S&K Trailer dari SYARAT_TRAILER_BAWAAN di app-core (surat penawaran customer + TOP/reimbursement) */
  distribusi_kecil: ['Tarif per ritase.', 'Varian long (CDE long dan CDD long) lebih tinggi Rp300.000 sampai Rp500.000 dari tarif standar, dan ditagihkan sesuai permintaan customer.', 'Surat jalan (DO, POD) disediakan oleh PT Indo Sukses Logistik.', 'Waktu tunggu lebih dari 4 jam dikenakan biaya tambahan.'],
  sewa_unit: [],
  customs_clearance: ['Harga belum termasuk biaya trucking.', 'Biaya dari instansi terkait (liner charges, packing, demurrage, detention, cleaning, LOLO, mechanic, storage, CFS, DOC, overtime, dan sejenisnya) ditagihkan cost to cost sesuai kwitansi resmi.', 'Biaya tambahan akan dikonfirmasi terlebih dahulu.', 'Marine insurance premium ditagihkan sesuai invoice value jika diperlukan.'],
  gudang_plb: ['Basis revenue ton adalah yang lebih besar antara berat (ton) dan volume (m3).', 'Storage bulanan dihitung per kelipatan 30 hari.', 'Layanan mengikuti ketentuan Pusat Logistik Berikat.'],
  sewa_container_empty: ['Argo harian dihitung sejak container keluar dari depo, berlaku 24 jam ke depan.', 'Toleransi keterlambatan pengembalian 2 jam.', 'Container diserahkan dalam kondisi bersih saat pertama disewa.', 'Harian dan mingguan belum termasuk LOLO. Bulanan sudah termasuk LOLO.'],
  warehouse_dry: ['Harga di atas belum termasuk PPN.', 'Pemberitahuan informasi order barang wajib disampaikan paling lambat H-3 sebelum barang masuk ke gudang.', 'Harga dapat berubah mengikuti perubahan tarif vendor, BBM, listrik PLN, atau kebijakan pemerintah.', 'Biaya penyimpanan (storage) dihitung minimal 5 hari. Apabila barang disimpan kurang dari 5 hari, biaya tetap dikenakan untuk 5 hari.', 'Ukuran pallet standar adalah 1 m x 1,2 m x 1 m atau 600 kg.', 'Biaya penyimpanan gudang dihitung berdasarkan jumlah pallet/tonase/CBM serta aktivitas barang masuk dan handling in/out selama bulan berjalan.', 'Biaya handling in dan handling out dikenakan satu kali pada awal aktivitas dan dihitung berdasarkan per pallet atau revenue ton sesuai realisasi barang.', 'Jam kerja gudang Senin-Jumat pukul 08.30 – 16.30 dan Sabtu pukul 09.00 – 14.30, sedangkan kegiatan stripping/stuffing mengikuti jam kerja tersebut.', 'Kegiatan operasional di luar jam kerja dikenakan biaya overtime sebesar Rp350.000/jam.', 'PT Indo Sukses Logistik (ISL) tidak bertanggung jawab atas kualitas, isi, dan sifat barang yang disimpan di gudang.', 'Pembayaran cash wajib dilakukan sebelum pengeluaran barang dan pemberitahuan jadwal pengeluaran barang wajib disampaikan paling lambat H-1 sebelum barang dikeluarkan.', 'Pembayaran hanya dilakukan melalui transfer ke: Bank Mandiri, Account No. 120-001117384-1, a.n PT Indo Sukses Logistik.'],
  warehouse_frozen: ['Harga di atas belum termasuk PPN.', 'Pemberitahuan informasi order barang wajib disampaikan paling lambat H-3 sebelum barang masuk ke gudang.', 'Harga dapat berubah mengikuti perubahan tarif vendor, BBM, listrik PLN, atau kebijakan pemerintah.', 'Biaya penyimpanan (storage) dihitung minimal 5 hari. Apabila barang disimpan kurang dari 5 hari, biaya tetap dikenakan untuk 5 hari.', 'Ukuran pallet standar adalah 1 m x 1,2 m x 1 m atau 600 kg.', 'Suhu penyimpanan maksimal -22°C.', 'Biaya penyimpanan gudang dihitung berdasarkan jumlah pallet/tonase/CBM serta aktivitas barang masuk dan handling in/out selama bulan berjalan.', 'Biaya handling in dan handling out dikenakan satu kali pada awal aktivitas dan dihitung berdasarkan per pallet atau revenue ton sesuai realisasi barang.', 'Jam kerja gudang Senin-Jumat pukul 08.30 – 16.30 dan Sabtu pukul 09.00 – 14.30, sedangkan kegiatan stripping/stuffing mengikuti jam kerja tersebut.', 'Kegiatan operasional di luar jam kerja dikenakan biaya overtime sebesar Rp350.000/jam.', 'PT Indo Sukses Logistik (ISL) tidak bertanggung jawab atas kualitas, isi, dan sifat barang yang disimpan di gudang.', 'Pembayaran cash wajib dilakukan sebelum pengeluaran barang dan pemberitahuan jadwal pengeluaran barang wajib disampaikan paling lambat H-1 sebelum barang dikeluarkan.', 'Pembayaran hanya dilakukan melalui transfer ke: Bank Mandiri, Account No. 120-001117384-1, a.n PT Indo Sukses Logistik.'],
  open_yard: ['Harga belum termasuk PPN dan pajak lain sesuai ketentuan yang berlaku.', 'Sewa dibayar di muka sesuai periode pembayaran yang tertulis pada penawaran. Invoice jatuh tempo 14 hari sejak diterbitkan.', 'Deposit jaminan dikembalikan setelah masa sewa berakhir, dikurangi kerusakan lahan atau tunggakan.', 'Biaya listrik, air, dan layanan lain ditagihkan sesuai pemakaian atau realisasi.', 'Keterlambatan pembayaran lebih dari 14 hari dapat menghentikan akses ke lahan sampai tunggakan dilunasi.', 'Pengakhiran masa sewa lebih awal diajukan tertulis 30 hari sebelumnya. Sewa dan deposit yang sudah dibayar tidak dikembalikan.', 'Penambahan luas sewa dapat diajukan dan mengikuti ketersediaan lahan serta tarif yang disepakati.', 'Lahan disewa khusus untuk Penyewa dan hanya digunakan untuk penumpukan kontainer dan barang non-berbahaya.', 'Lahan dikembalikan dalam keadaan bersih saat masa sewa berakhir.', 'Barang dan kontainer di lahan menjadi tanggung jawab Penyewa, termasuk asuransinya.', 'Penyewa dapat mengakses lahan 24 jam sesuai prosedur keamanan lokasi.', 'Penawaran berlaku 14 hari sejak tanggal surat.']
};
/* Template FF: hanya angka bawaan; S&K dirakit otomatis (syaratFF), teks sendiri disimpan di sk2 */
FL.FF_AWAL = { masaBerlakuHari: 5, topHari: 30 };
const PENG = () => { const p = QT()._PENG; return typeof p === 'function' ? p() : (p || null); };
FL.ffMaster = () => { const p = PENG(); return { ...FL.FF_AWAL, ...(p && p.ffMaster) }; };

/* S&K tipe body (Trucking Distribusi) dan tipe buntut (Trailer): dikelola di Master Rate > Lini Bisnis. Di penawaran hanya dibaca. */
function skTipeMaster(liniKey) {
  const mr = C().MR ? C().MR() : null; const l = mr && (mr.lini || []).find(x => x.id === liniKey);
  return (l && l.skTipe && typeof l.skTipe === 'object') ? l.skTipe : {};
}
FL.skTipeMaster = skTipeMaster;
const BUNTUT = { rangka: 'Skeleton', flatbed: 'Flatbed', lowbed: 'Lowbed', dolly: 'Dolly' };
const BODY = {
  boxdry: { nama: 'Box Dry', kelas: ['Blind Van', 'CDE', 'CDD', 'FUSO', 'Tronton'] },
  reefer: { nama: 'Box Reefer', kelas: ['CDE', 'CDD', 'FUSO', 'Tronton'] },
  bak: { nama: 'Bak', kelas: ['CDE', 'CDD', 'FUSO', 'Tronton'] },
  lostbak: { nama: 'Lost bak', kelas: ['CDD', 'FUSO', 'Tronton'] },
  wingbox: { nama: 'Wing Box', kelas: ['Blind Van', 'CDE', 'CDD', 'FUSO', 'Tronton'] },
  threeway: { nama: 'Three way', kelas: ['FUSO', 'Tronton'] },
  towing: { nama: 'Towing', kelas: ['FUSO', 'Tronton'] }
};
FL.BUNTUT = BUNTUT; FL.BODY = BODY;
/* daftar tipe body (bawaan + tambahan dari katalog lini distribusi_kecil, grup "tipe") */
function daftarBody() {
  const o = Object.entries(BODY).map(([k, v]) => ({ key: k, ...v, kelas: v.kelas.flatMap(c => c === 'CDE' || c === 'CDD' ? [c, c + ' Long'] : [c]) }));
  katalogLini('distribusi_kecil', 'tipe').forEach(k => o.push({ key: k.id, nama: k.nama, kelas: k.kelas || [], custom: true, kid: k.id }));
  return o;
}
FL.daftarBody = daftarBody;
/* Blok Distribusi (5 Nov 2026): blok pertama bertipe tertentu memakai kunci tipenya (boxdry); blok tambahan bertipe sama memakai "tipe@n".
   Urutan dan huruf (A, B, ...) mengikuti field urut (waktu dibuat); blok lama tanpa urut mengikuti urutan katalog. */
const tipeBlok = k => String(k).split('@')[0];
function daftarBlok(st) {
  const o = [], b = (st && st.bodies) || {};
  daftarBody().forEach((t, i) => { o.push({ ...t, _u: i - 1000 }); Object.keys(b).filter(k => k.startsWith(t.key + '@')).forEach(k => o.push({ ...t, key: k, tipe: t.key, salinan: true, _u: i - 1000 })); });
  o.forEach(x => { if (b[x.key] && b[x.key].urut) x._u = b[x.key].urut; });
  return o.sort((p, q) => p._u - q._u);
}
const judulBlok = (st, b) => { const j = String(((st.bodies || {})[b.key] || {}).judul || '').trim(); return j || (b.salinan ? `${b.nama} (${b.key.split('@')[1]})` : b.nama); };
const isiBaris = r => !!(String(r.tujuan || '').trim() || String(r.ket || '').trim() || Object.values(r.h || {}).some(v => num(v) > 0));

/* ============================ KALKULATOR BIAYA RUTE (internal, tidak pernah masuk PDF) ============================ */
/* jarak pulang-pergi / konsumsi BBM x harga solar + tol + biaya lain = estimasi biaya per trip. Dasar menimbang uang jalan atau tarif rute. */
/* K-01: kalkulator ada di laci samping, dibuka dari tombol kecil. Isiannya tidak ikut tersimpan ke penawaran. */
const KALK = { rute: '', jarak: '', kmPerLiter: '', solar: '', tol: '', lain: '' };
function htmlKalkulator() {
  if (!lihatInt()) return '';
  return `<div class="fl-baris-tombol" style="margin-top:10px"><button type="button" class="fl-chipbtn" data-fla="kalk-buka">Kalkulator biaya rute (internal)</button><span class="fl-mut">Alat bantu menimbang harga jual. Tidak masuk PDF.</span></div>`;
}
function hasilKalk() { const jarak = num(KALK.jarak) || 0, km = num(KALK.kmPerLiter) || 0, solar = num(KALK.solar) || 0, tol = num(KALK.tol) || 0, lain = num(KALK.lain) || 0, bbm = km > 0 ? jarak / km * solar : 0; return { bbm, tol, lain, total: bbm + tol + lain }; }
function bukaKalkulator() {
  const c = C(); if (!c.bukaPanel) return;
  const f = (k, label, ph, angka = true) => `<label class="fl-f"><span>${label}</span><input data-kk="${k}" ${angka ? 'inputmode="decimal"' : ''} value="${esc(KALK[k] === '' ? '' : (angka ? fmt(KALK[k]) : KALK[k]))}" placeholder="${esc(ph)}" autocomplete="off"></label>`;
  const p = c.bukaPanel(`<header class="mr-panel__kepala"><div><h2>Kalkulator biaya rute</h2><p class="mr-sub">Internal, tidak masuk penawaran</p></div><button class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">×</button></header>
    <div class="mr-panel__isi">${f('rute', 'Rute', 'Patimban – Subang', false)}${f('jarak', 'Jarak pulang-pergi (km)', '0')}${f('kmPerLiter', 'Konsumsi (km per liter)', '4')}${f('solar', 'Harga solar (Rp/liter)', '6.800')}${f('tol', 'Tol (Rp)', '0')}${f('lain', 'Biaya lain (Rp)', 'Parkir, retribusi, makan')}
    <div class="fl-ringkas" id="kk-hasil"></div><div class="fl-mut">Hasil tidak tersimpan. Salin angkanya sendiri ke harga jual bila perlu.</div></div>`, 'sempit');
  const hitung = () => { const h = hasilKalk(), el = p.querySelector('#kk-hasil'); if (el) el.innerHTML = `<div><small>BBM</small><b>${fmtRp(h.bbm)}</b></div><div><small>Tol + lain</small><b>${fmtRp(h.tol + h.lain)}</b></div><div><small>Estimasi biaya per trip</small><b>${fmtRp(h.total)}</b></div>`; };
  p.querySelectorAll('[data-kk]').forEach(i => i.addEventListener('input', () => { KALK[i.dataset.kk] = i.dataset.kk === 'rute' ? i.value : (num(i.value) ?? ''); hitung(); }));
  hitung();
}

/* ============================ KOMPONEN TAMPILAN BERSAMA ============================ */
/* kotak katalog layanan tersimpan (per blok). fields: [{k, nama, ph, num, opsi}] */
function htmlKatalog(st, lini, grup, fields, judulTambah, terpilih) {
  /* KI-01: tombol "tambah item katalog" dan "sekali pakai" dihapus. Item masuk katalog lewat ikon simpan di ujung baris item tambahan. */
  const items = katalogLini(lini, grup);
  if (!items.length) return '';
  const daftar = items.map(c => `<div class="fl-kat__i"><label><input type="checkbox" data-fla="kat-pilih" data-flx="${esc(c.id)}" data-flg="${esc(grup)}" ${terpilih(c.id) ? 'checked' : ''}> <span>${esc(c.label || c.n || c.nama || c.uraian || c.tipe || c.rute || 'Layanan')}</span></label>${bisaEdit() ? `<button type="button" class="fl-x" data-fla="kat-hapus" data-flx="${esc(c.id)}" aria-label="Hapus dari katalog" title="Hapus dari katalog">×</button>` : ''}</div>`).join('');
  return `<div class="fl-kat"><div class="fl-mut">Layanan tersimpan di katalog. Centang untuk masuk ke tabel dan PDF.</div>${daftar}</div>`;
}
const ambilFormKatalog = (root, grup) => { const box = root.querySelector(`[data-flkat="${CSS.escape(grup)}"]`); const o = {}; if (box) box.querySelectorAll('[data-kf]').forEach(x => { o[x.dataset.kf] = x.value.trim(); }); return o; };

/* ============================ MESIN 1: TABEL (Depo, Trailer, Sewa Unit) ============================ */
const MESIN = {};
/* saran jual Master Rate di bawah sel harga (dipakai lini yang kolom pengisiannya hanya harga jual) */
const htmlSaranSel = (cfg, b, r, k, id) => {
  const dim = dimUkuran(b, k);
  if (cfg.tarifMinimum) {
    if (!minAktifCfg(cfg)) return '';
    /* Depo: tanpa teks tarif minimum, rekomendasi, atau ikon atur di formulir (8 Nov 2026): rekomendasi jadi bayangan di kolom harga, minimum cukup angka merah; diatur di Pengaturan lini */
    if (cfg.sembunyiMin) return '';
    const sp = minSpek(cfg, b, r, k); if (!sp) return '<div class="fl-saran fl-min" data-flo hidden></div>';   /* penampung: petunjuk muncul langsung begitu nama lokasi/tipe diisi */
    const inf = tarifMinimumInfo(cfg.liniKey, sp.nama, sp.dim), mn = inf ? inf.min : null, rendah = dibawahMin(cfg, b, r, k), v = num(r[k.k]), master = lihatInt();   /* master dengan tampilan internal menyala */
    const asal = !master ? '' : inf && inf.atur ? ' · diatur master' : inf && inf.vendor ? ` · tertinggi: ${esc(inf.vendor)}` : '';
    /* master: ikon pensil di ujung baris membuka panel kecil (pilih dari vendor Master Rate, ketik manual, atau kembali otomatis) */
    const pen = id && master && bisaEdit() ? `<button type="button" class="fl-min__ed" data-fla="min-buka" data-flx="${esc(id)}" aria-label="Atur tarif minimum" title="Atur tarif minimum untuk semua akun">${IKON_PENSIL}</button>` : '';
    const teks = (ada(mn) ? (rendah ? `▼ Di bawah tarif minimum <b>${fmtRp(mn)}</b> (kurang ${fmtRp(mn - v)})` : `Tarif minimum: <b>${fmtRp(mn)}</b>${asal}`) : 'Tarif minimum: belum ada di Master Rate');
    const kelas = `fl-saran fl-min${rendah ? ' is-rendah' : ''}${ada(mn) ? '' : ' fl-min--kosong'}`;
    return `<div class="${kelas}" data-flo><span>${teks}</span>${pen}</div>${pen && UI.minBuka === id ? panelMin(cfg, sp, id, inf) : ''}`;
  }
  const s = rekomendasiJual(null, cfg.liniKey, r.uraian, saranMR(cfg.liniKey, r.uraian, dim)); return ada(s) ? `<div class="fl-saran">Rekomendasi harga jual: <b>${fmtRp(bulat1000(s))}</b></div>` : '';
};
/* panel kecil atur tarif minimum (hanya master): chip per vendor, kolom ketik manual, tombol otomatis */
function panelMin(cfg, sp, id, inf) {
  const kand = minKandidat(cfg.liniKey, sp.nama, sp.dim), now = inf && inf.min;
  const chip = c => `<button type="button" class="fl-minp__c${inf && inf.atur && c.min === now ? ' is-on' : ''}" data-fla="min-pilih" data-flx="${esc(id)}|${c.min}">${esc(c.vendor || 'Vendor')} <b>${fmtRp(c.min)}</b></button>`;
  return `<div class="fl-minp" data-flminp>${kand.length ? `<div class="fl-minp__ch">${kand.map(chip).join('')}</div>` : '<div class="fl-minp__k">Belum ada tarif vendor di Master Rate. Ketik manual.</div>'}
    <div class="fl-minp__m"><span>Rp</span><input inputmode="numeric" data-fn="1" data-flmin="${esc(id)}" value="${inf && inf.atur ? esc(String(now)) : ''}" placeholder="Ketik manual" aria-label="Tarif minimum manual"><button type="button" class="fl-minp__s" data-fla="min-simpan" data-flx="${esc(id)}">Simpan</button>${inf && inf.atur ? `<button type="button" class="fl-minp__o" data-fla="min-otomatis" data-flx="${esc(id)}">Otomatis</button>` : ''}</div></div>`;
}
MESIN.tabel = {
  awal(cfg) {
    const o = { rows: Object.fromEntries(cfg.bagian.map((b, i) => [String(i), clone(b.baris)])), opsi: clone(cfg.opsiAwal || {}) };
    /* formulir centang: semua layanan tercentang; bila Template lini bisnis sudah disimpan, hanya layanan yang ada di template (dicocokkan dari nama) */
    if (cfg.centang) {
      const T = window.ISLTemplate, tpl = cfg.liniKey && T && T.tersimpan(cfg.liniKey) ? T.baris(cfg.liniKey) : [];
      const cocok = nama => { const n = normT(nama); return tpl.some(x => { const ln = normT(x.layananNama || x.layanan); return ln === n || ln.startsWith(n + ' ') || n.startsWith(ln + ' '); }); };
      Object.values(o.rows).forEach(rows => rows.forEach(r => { r.on = tpl.length ? cocok(r.uraian) || NAMA_FEE.includes(r.uraian) : !r.awalMati; }));   /* Fee administrasi selalu tercentang bawaan (9 Nov 2026): bukan layanan Master Rate, jadi tidak ikut daftar template */
    } if (cfg.blokAwalOff) o.off = Object.fromEntries(cfg.blokAwalOff.map(i => [String(i), true])); return o; },
  html(st, cfg, e) {
    let h = cfg.htmlAtas ? cfg.htmlAtas(st, e) : '';
    if (cfg.centang) h += this.ringkasCentang(cfg, st);
    (cfg.centang ? urutCampur : urutBlok)(cfg, st).forEach(bi => {
      if (typeof bi === 'string') { h += htmlBlokX(st, cfg, bi); return; }
      const b = cfg.bagian[bi];
      if (st.off && st.off[bi]) return;
      if (b.gabungKe !== undefined) return;
      if (b.tampil && !b.tampil(st)) return;
      if (cfg.centang) { h += this.centangBagian(cfg, b, bi, st); return; }
      b.kolom.forEach(k => { if (k.opsi) h += datalist(`fl-dl-${bi}-${k.k}`, k.opsi); });
      const kat = htmlKatalog(st, cfg.katLini || cfg.key, b.judul, b.kolom.map(k => ({ k: k.k, nama: k.nama, ph: k.ph, num: k.num })), '', id => (st.rows[bi] || []).some(r => r._cid === id));
      if (cfg.htmlBlok) { h += cfg.htmlBlok(st, b, bi, kat); return; }
      h += kat;
      if (cfg.kartuHp) { h += this.kartuBagian(cfg, b, bi, st); return; }
      const kol = cfg.kolomB ? cfg.kolomB(st, b, bi) : b.kolom;   /* kolom aktif: sebagian kolom hanya tampil untuk tipe tertentu (Sewa Unit) */
      const kepalaB = `<div class="fl-bagian fl-bagian--h">${bisaEdit() ? `<span class="fl-grup-nama">${inpTeks(`judulBlok.${bi}`, judulTampil(st, bi, b), b.judul, 'class="fl-u" aria-label="Nama blok"')}</span>` : `<span>${esc(judulTampil(st, bi, b))}</span>`}${tombolHapusBlok(bi, this)}</div>${b.sub ? `<div class="fl-mut">${esc(b.sub)}</div>` : ''}`;
      h += kepalaB + `<div class="fl-tbl"><table><thead><tr>${kol.map(k => `<th${k.num ? ' class="r"' : ''}>${esc(k.nama)}</th>`).join('')}<th></th></tr></thead><tbody>`;
      const rows = st.rows[bi] || [];
      if (!rows.length) h += `<tr><td colspan="${kol.length + 1}" class="fl-mut" style="text-align:center;padding:10px">Belum ada baris. Klik “+ Tambah baris”.</td></tr>`;
      rows.forEach((r, ri) => {
        /* kelompok per tipe container (Sewa Container Empty): judul tipe di atas setiap kelompok */
        if (b.kelompokTipe && (ri === 0 || rows[ri - 1].tipe !== r.tipe)) h += `<tr class="fl-grup"><td colspan="${kol.length + 1}">${esc(r.tipe || '—')}</td></tr>`;
        h += '<tr>' + kol.map(k => {
          const p = `rows.${bi}.${ri}.${k.k}`, v = r[k.k];
          if (k.tetap && !r._baru && !r._cid) return `<td data-label="${esc(k.nama)}">${esc(v)}</td>`;
          if (k.num) return `<td data-label="${esc(k.nama)}">${inpAngka(p, v, k.ph || '0', attrRendah(cfg, b, r, k))}${cfg.saranJual ? htmlSaranSel(cfg, b, r, k, `${bi}.${ri}.${k.k}`) : (cfg.modalSel ? htmlInt(num(v), cfg.modalSel(r, k, bi), cfg.liniKey, 'Modal', cfg.namaSel ? cfg.namaSel(r, k) : null) : '')}</td>`;
          return `<td data-label="${esc(k.nama)}">${inpTeks(p, v, k.ph, k.opsi ? `list="fl-dl-${bi}-${k.k}"` : '')}</td>`;
        }).join('') + `<td class="fl-aksi">${bisaEdit() ? `${bisaKatalog() && (r._baru || r._cid) ? `<button type="button" class="fl-ikon" data-fla="baris-simpan" data-flx="${bi}.${ri}" title="Simpan item ke katalog: jadi referensi tarif untuk item yang sama di penawaran berikutnya" aria-label="Simpan item ke katalog">${IKON_SIMPAN}</button>` : ''}<button type="button" class="fl-x" data-fla="baris-hapus" data-flx="${bi}.${ri}" aria-label="Hapus baris" title="Hapus baris">×</button>` : ''}</td></tr>`;
        const ref = r._baru && !r._cid ? this.refTabel(cfg, b, r) : null;
        if (ref) h += `<tr class="fl-refrow"><td colspan="${kol.length + 1}"><div class="fl-bx__ref" data-flo>Tersimpan di katalog: ${esc(ref.label || '')}${kol.filter(k => k.num && ada(num((ref.vals || {})[k.k]))).map(k => ` · ${esc(k.nama)} ${fmtRp(num(ref.vals[k.k]))}`).join('')} <button type="button" class="fl-tuju" data-fla="baris-ref" data-flx="${bi}.${ri}|${esc(ref.id)}">Pakai referensi ini</button></div></td></tr>`;
      });
      h += `</tbody></table></div>${bisaEdit() ? `<div><button type="button" class="fl-tambah fl-tambah--kecil" data-fla="baris-tambah" data-flx="${bi}">+ Tambah baris</button></div>` : ''}`;
    });
    return h + (cfg.htmlBawah ? cfg.htmlBawah(st, e) : '');
  },
  /* baris buntut standar yang harganya kosong dan akan memakai harga referensi (untuk pop-up konfirmasi sebelum pratinjau dan terbitkan) */
  itemReferensi(st, cfg) {
    const out = [];
    cfg.bagian.forEach((b, bi) => { if (!b.refLokasi || (st.off && st.off[bi])) return; lokasiKartu(st.rows[bi] || []).forEach(r => { if (!bakuBuntut(r) || !String(r.rute || '').trim()) return; [['h20', '20 ft', '20ft'], ['h40', '40 ft', '40ft']].forEach(([k, l, u]) => { if (!(num(r[k]) > 0)) { const v = refTrailer(r.rute, u); if (v) out.push({ nama: `${r.rute} (${l})`, harga: v }); } }); }); });
    return out;
  },
  aksi(a, x, st, cfg, root, g) {
    if (a === 'kol-tambah') { const k = 'b' + x, X = (st.kolX = st.kolX || {}); X[k] = X[k] || []; if (X[k].length < MAKS_KOL) X[k].push({ id: uidF('k'), h: '' }); return true; }
    if (a === 'kol-hapus') { const [bi, j] = String(x).split('.').map(Number), [k] = kolTambahan(st, bi).splice(j, 1); if (k) (st.rows[bi] || []).forEach(r => { if (r.x) delete r.x[k.id]; }); return true; }
    if (a === 'grup-buka') { const i = +x; if (UI.buka.has(i)) UI.buka.delete(i); else UI.buka.add(i); return true; }
    if (a === 'grup-ubah') { UI.ubahBlok = +x; UI.buka.add(+x); return true; }
    if (a === 'grup-selesai') { UI.ubahBlok = null; return true; }
    if (a === 'ket-buka') { UI.ket.add(String(x)); return true; }
    if (a === 'baris-tambah') { const b = cfg.bagian[+x], o = { _baru: true }; if (cfg.centang) { o.on = true; UI.buka.add(+x); } b.kolom.forEach(k => { o[k.k] = k.default ?? ''; }); if (b.kelompokTipe) { const akhir = (st.rows[+x] || []).slice(-1)[0]; if (akhir) o.tipe = akhir.tipe || ''; } if (cfg.htmlBlok) { o.g = gidBaru(); UI.trl = `${x}|${o.g}`; } (st.rows[+x] = st.rows[+x] || []).push(o); return true; }
    if (a === 'baris-hapus') { const [bi, ri] = String(x).split('.').map(Number), r = st.rows[bi].splice(ri, 1)[0]; UI.ubahBaris = null; if (cfg.centang && r && !r._baru && !r._cid) { const g0 = st.buang = st.buang || {}; (g0[bi] = g0[bi] || []).push(r); } return true; }
    if (a === 'baris-pulih') { const [bi, i] = String(x).split('.').map(Number), r = ((st.buang || {})[bi] || []).splice(i, 1)[0]; if (r) (st.rows[bi] = st.rows[bi] || []).push(r); return true; }
    if (a === 'baris-ref') { const [pos, cid] = String(x).split('|'), [bi, ri] = pos.split('.').map(Number), r = (st.rows[bi] || [])[ri], c = FL.katalog.find(k => k.id === cid); if (!r || !c) return false; cfg.bagian[bi].kolom.forEach(k => { if (c.vals && c.vals[k.k] !== undefined && c.vals[k.k] !== '') r[k.k] = c.vals[k.k]; }); r._cid = c.id; return true; }
    if (a === 'kat-pilih-on' || a === 'kat-pilih-off') {
      const bi = cfg.bagian.findIndex(b => b.judul === g), c = FL.katalog.find(k => k.id === x); if (bi < 0 || !c) return false;
      st.rows[bi] = st.rows[bi] || [];
      if (a === 'kat-pilih-on') { const o = { _cid: c.id }; if (cfg.centang) o.on = true; cfg.bagian[bi].kolom.forEach(k => { o[k.k] = (c.vals || {})[k.k] ?? ''; }); st.rows[bi].push(o); }
      else st.rows[bi] = st.rows[bi].filter(r => r._cid !== x);
      return true;
    }
    return false;
  },
  /* pengisian di HP (dan desktop) untuk lini yang kartuHp: satu kartu per layanan, harga 20 ft dan 40 ft berdampingan */
  kartuBagian(cfg, b, bi, st) {
    const rows = st.rows[bi] || [], p = `rows.${bi}`, uraian = b.kolom.find(k => k.k === 'uraian') || b.kolom[0], satuanK = b.kolom.find(k => k.k === 'satuan');
    const kartu = rows.map((r, ri) => {
      const baru = r._baru || r._cid, nama = uraian.tetap && !baru ? esc(r[uraian.k]) : inpTeks(`${p}.${ri}.${uraian.k}`, r[uraian.k], uraian.ph || 'Nama layanan');
      const sat = satuanK ? (satuanK.tetap && !baru ? esc(r[satuanK.k]) : inpTeks(`${p}.${ri}.${satuanK.k}`, r[satuanK.k], satuanK.ph || '')) : '';
      const angka = b.kolom.filter(k => k.num).map(k => `<label class="fl-kf"><span>${esc(k.nama)}</span>${inpAngka(`${p}.${ri}.${k.k}`, r[k.k], k.ph || '0', attrRendah(cfg, b, r, k))}${cfg.saranJual ? htmlSaranSel(cfg, b, r, k, `${bi}.${ri}.${k.k}`) : ''}</label>`).join('');
      const teks = b.kolom.filter(k => !k.num && !k.tetap && k !== uraian && k !== satuanK).map(k => `<label class="fl-kf fl-kf--lebar"><span>${esc(k.nama)}</span>${inpTeks(`${p}.${ri}.${k.k}`, r[k.k], k.ph || '', k.opsi ? `list="fl-dl-${bi}-${k.k}"` : '')}</label>`).join('');
      const aksi = bisaEdit() ? `${bisaKatalog() && baru ? `<button type="button" class="fl-ikon" data-fla="baris-simpan" data-flx="${bi}.${ri}" title="Simpan item ke katalog: jadi referensi tarif untuk item yang sama di penawaran berikutnya" aria-label="Simpan item ke katalog">${IKON_SIMPAN}</button>` : ''}<button type="button" class="fl-x" data-fla="baris-hapus" data-flx="${bi}.${ri}" aria-label="Hapus baris" title="Hapus baris">×</button>` : '';
      return `<div class="fl-kartu-baris"><div class="fl-kartu-baris__h"><div><div class="fl-kartu-baris__nama">${nama}</div>${sat ? `<div class="fl-kartu-baris__sat">${sat}</div>` : ''}</div>${aksi}</div>${angka}${teks}</div>`;
    }).join('');
    const judulKolom = [uraian.nama || 'Layanan', ...b.kolom.filter(k => k.num).map(k => k.nama), ...b.kolom.filter(k => !k.num && !k.tetap && k !== uraian && k !== satuanK).map(k => k.nama)];
    const hd = `<div class="fl-kartu-hd">${judulKolom.map(t => `<span>${esc(t)}</span>`).join('')}</div>`;
    return `<div class="fl-bagian fl-bagian--h">${bisaEdit() ? `<span class="fl-grup-nama">${inpTeks(`judulBlok.${bi}`, judulTampil(st, bi, b), b.judul, 'class="fl-u" aria-label="Nama blok"')}</span>` : `<span>${esc(judulTampil(st, bi, b))}</span>`}${tombolHapusBlok(bi, this)}</div>${b.sub ? `<div class="fl-mut">${esc(b.sub)}</div>` : ''}${hd}<div class="fl-kartus">${kartu || '<div class="fl-mut" style="text-align:center;padding:10px">Belum ada baris. Klik “+ Tambah baris”.</div>'}</div>${bisaEdit() ? `<div><button type="button" class="fl-tambah fl-tambah--kecil" data-fla="baris-tambah" data-flx="${bi}">+ Tambah baris</button></div>` : ''}`;
  },
  /* ---------- formulir centang (Depo): ringkasan, kelompok yang bisa dilipat, layanan dicentang lalu diisi harga 20 ft dan 40 ft ---------- */
  ringkasCentang(cfg, st) {
    let isi = 0, rendah = 0;
    cfg.bagian.forEach((b, bi) => { if (st.off && st.off[bi]) return; (st.rows[bi] || []).forEach(r0 => { const r = barisEf(cfg, b, r0); if (!rowAktif(r, b.kolom)) return; if (adaHarga(r, b.kolom)) isi++; if (b.kolom.filter(k => k.num).some(k => dibawahMin(cfg, b, r, k))) rendah++; }); });
    return `<div class="fl-ck__ring" data-flo><span class="fl-ck__chip ${isi ? 'ok' : ''}">${isi} layanan terisi</span>${rendah ? `<span class="fl-ck__chip bad">▼ ${rendah} di bawah minimum</span>` : ''}${lihatInt() ? `<span class="fl-ck__chip">Markup ${fmt(targetLini(cfg.liniKey), 1)}%</span>` : ''}</div>`;
  },
  centangBagian(cfg, b, bi, st) {
    const kx = kolTambahan(st, bi), jk = judulKolom(st, bi), pos = urutCampur(cfg, st).indexOf(bi);
    const rows = st.rows[bi] || [], ed = bisaEdit(), buka = UI.buka.has(bi), ubah = UI.ubahBlok === bi, numK = b.kolom.filter(k => k.num), ketK = b.kolom.find(k => k.k === 'ket');
    const jml = rows.filter(r => barisTerisi(barisEf(cfg, b, r), b.kolom)).length, judul = tanpaHuruf(judulTampil(st, bi, b));
    rows.forEach(r => { if (satuTunggal(b, r)) r._fee = true; });   /* tetap satu harga walau namanya diganti */
    const baris = rows.map((r, ri) => {
      const on = rowAktif(r, b.kolom), ubahN = ed && UI.ubahBaris === `${bi}.${ri}`, baru = ubahN || !!(r._baru || r._cid), p = `rows.${bi}.${ri}`, kunciKet = `${bi}.${ri}`;
      const nama = baru ? inpTeks(`${p}.uraian`, r.uraian, 'Nama layanan', 'aria-label="Nama layanan" data-flblok="1"') : `<b>${esc(r.uraian)}</b>`;
      const sat = baru ? inpTeks(`${p}.satuan`, r.satuan, 'per kontainer', 'aria-label="Satuan"') : (r.satuan ? `<small>${esc(r.satuan)}</small>` : '');
      const cek = `<input type="checkbox" data-fl="${p}.on" ${on ? 'checked' : ''} aria-label="Tawarkan ${esc(r.uraian || 'layanan')}">`;
      const aksi = ed ? `${ubahN ? `<button type="button" class="fl-ikon" data-fla="nm-selesai" aria-label="Selesai mengubah layanan" title="Selesai (Enter)">${IKON_CEK}</button>` : baru ? '' : tombolUbahNama(`${bi}.${ri}`)}${baru && bisaKatalog() ? `<button type="button" class="fl-ikon" data-fla="baris-simpan" data-flx="${bi}.${ri}" title="Simpan item ke katalog: jadi referensi tarif untuk item yang sama di penawaran berikutnya" aria-label="Simpan item ke katalog">${IKON_SIMPAN}</button>` : ''}<button type="button" class="fl-x" data-fla="baris-hapus" data-flx="${bi}.${ri}" aria-label="Hapus baris" title="Hapus baris">×</button>` : '';
      const geser = ed && rows.length > 1 ? peganganGeser('baris', `${bi}.${ri}`, `layanan ${r.uraian || ''}`) : '';
      const kepala = baru
        ? `<div class="fl-ck__row">${geser}${cek}<div class="fl-ck__t2 fl-ck__t2--in">${nama}${sat}</div><span class="fl-ck__aksi">${aksi}</span></div>`
        : `<div class="fl-ck__row">${geser}<label class="fl-ck__cbl">${cek}<span class="fl-ck__t2">${nama}${sat}</span></label><span class="fl-ck__aksi">${aksi}</span></div>`;
      const bungkus = (kls, isi) => `<div class="fl-ck__r${kls}" style="--kx:${kx.length}" data-gsr="baris" data-gi="${ri}">${isi}</div>`;
      if (!on) return bungkus('', kepala);
      const f = k => `<div class="fl-ck__f"><span data-flo>${esc(String(jk[k.k] || '').trim() || tanpaRp(k.nama))}</span><div class="fl-ck__in"><em>Rp</em>${inpAngka(`${p}.${k.k}`, r[k.k], ghostRek(cfg, b, r, k).ph, ghostRek(cfg, b, r, k).at)}</div>${cfg.saranJual ? htmlSaranSel(cfg, b, r, k, `${bi}.${ri}.${k.k}`) : ''}</div>`;
      const ket = ketK ? ((String(r.ket || '').trim() || UI.ket.has(kunciKet))
        ? `<label class="fl-ck__ketw"><span class="fl-ck__kl">Keterangan <small>(tampil di PDF, opsional)</small></span>${inpTeks(`${p}.ket`, r.ket, 'Mis. Buka pintu')}</label>`
        : `<div class="fl-ck__ketw"><button type="button" class="fl-ck__lnk" data-fla="ket-buka" data-flx="${kunciKet}">+ Tambah keterangan</button></div>`) : '';
      const lain = kx.length ? `<div class="fl-ck__x">${kx.map(c => `<label class="fl-ck__f"><span data-flo>${esc(c.h || 'Kolom baru')}</span>${inpTeks(`${p}.x.${c.id}`, (r.x || {})[c.id], 'Opsional', 'data-ang="1"')}</label>`).join('')}</div>` : '';
      return bungkus(' on', `${kepala}<div class="fl-ck__f2">${(satuTunggal(b, r) ? numK.slice(0, 1).map(k => ({ ...k, nama: 'Tarif per invoice (Rp)' })) : numK).map(f).join('')}</div>${lain}${ket}`);
    }).join('');
    /* ubah/hapus blok: ikon sejajar dengan nama blok di kepala kelompok (tanpa baris sendiri); baris nama hanya muncul saat mengubah nama */
    const tb = ed && ubah ? `<div class="fl-ck__tb fl-ck__tb--ubah"><span class="fl-grup-nama">${inpTeks(`judulBlok.${bi}`, judulTampil(st, bi, b), b.judul, 'class="fl-u" data-flblok="1" aria-label="Nama blok"')}</span><button type="button" class="fl-ikon" data-fla="grup-selesai" data-flx="${bi}" aria-label="Selesai mengubah nama blok" title="Selesai (Enter)">${IKON_CEK}</button></div>` : '';
    const ikonBlok = ed && buka && !ubah ? `<span class="fl-ck__ic"><button type="button" class="fl-ikon" data-fla="grup-ubah" data-flx="${bi}" aria-label="Ubah nama blok ${esc(judul)}" title="Ubah nama blok">${IKON_PENSIL}</button><button type="button" class="fl-ikon fl-ikon--b" data-fla="bag-hapus" data-flx="${bi}" aria-label="Hapus blok ${esc(judul)}" title="Hapus blok: disembunyikan dari formulir dan PDF">${IKON_TUTUP}</button></span>` : '';
    const kepKol = ed ? `<div class="fl-ck__kol" style="--kx:${kx.length}">${inpTeks(`judulKol.b${bi}.uraian`, jk.uraian, 'Nama layanan', 'aria-label="Judul kolom layanan"')}${numK.map(k => inpTeks(`judulKol.b${bi}.${k.k}`, jk[k.k], tanpaRp(k.nama), `aria-label="Judul kolom ${esc(tanpaRp(k.nama))}"`)).join('')}${kx.map((c, j) => `<span class="fl-bx__kx">${inpTeks(`kolX.b${bi}.${j}.h`, c.h, 'Kolom baru', 'aria-label="Judul kolom tambahan"')}<button type="button" class="fl-x" data-fla="kol-hapus" data-flx="${bi}.${j}" aria-label="Hapus kolom" title="Hapus kolom">×</button></span>`).join('')}${kx.length < MAKS_KOL ? `<button type="button" class="fl-tambah fl-tambah--kecil" data-fla="kol-tambah" data-flx="${bi}">+ Tambah kolom</button>` : ''}</div>` : '';
    const grip = ed && cfg.bagian.length > 1 ? peganganGeser('blok', bi, `blok ${judul}`) : '';
    const isiBuka = buka ? `<div class="fl-ck__b">${tb}${kepKol}${htmlKatalog(st, cfg.katLini || cfg.key, b.judul, b.kolom.map(k => ({ k: k.k, nama: k.nama, ph: k.ph, num: k.num })), '', id => rows.some(r => r._cid === id))}${baris || '<div class="fl-mut" style="padding:12px">Belum ada layanan. Tambahkan lewat tombol di bawah.</div>'}${chipPulih('baris-pulih', ((st.buang || {})[bi] || []).map((r, i) => [`${bi}.${i}`, r.uraian]))}${ed ? `<div class="fl-ck__tbh"><button type="button" class="fl-tambah" data-fla="baris-tambah" data-flx="${bi}">+ Tambah layanan manual</button></div>` : ''}</div>` : '';
    return `<section class="fl-ck ${buka ? 'is-buka' : ''}" data-gsr="blok" data-gi="${bi}"><div class="fl-ck__h">${grip}<button type="button" class="fl-ck__t" data-fla="grup-buka" data-flx="${bi}" aria-expanded="${buka}"><span class="fl-ck__bd">${huruf(pos)}</span><span class="fl-ck__nm"><b>${esc(judul)}</b>${b.sub ? `<small>${esc(b.sub)}</small>` : ''}</span></button>${ikonBlok}<button type="button" class="fl-ck__t fl-ck__t--n" data-fla="grup-buka" data-flx="${bi}" tabindex="-1" aria-hidden="true"><span class="fl-ck__n ${jml ? '' : 'kosong'}" data-flo>${jml} / ${rows.length}</span><i class="fl-ck__cv" aria-hidden="true"></i></button></div>${isiBuka}</section>`;
  },
  labelBlok(cfg, k) { const b = cfg.bagian[+k]; return b ? b.judul : null; },
  refTabel(cfg, b, r) { const kol = b.kolom.find(k => !k.num && !k.opsi && k.k !== 'ket') || b.kolom[0], kunci = normT(r[kol.k]); if (!kunci) return null; return katalogLini(cfg.katLini || cfg.key, b.judul).find(c => c.vals && normT(c.vals[kol.k]) === kunci && b.kolom.some(k => k.num && ada(num(c.vals[k.k])) && num(c.vals[k.k]) !== num(r[k.k]))) || null; },
  katItem(cfg, grup, vals) { if (!Object.values(vals).some(Boolean)) throw new Error('Isi minimal satu kolom.'); const b = cfg.bagian.find(z => z.judul === grup); const lab = b ? (b.kolom.filter(k => !k.num).map(k => vals[k.k]).filter(Boolean).join(' – ')) : ''; return { grup, vals, label: lab || Object.values(vals).find(Boolean) || 'Layanan' }; },
  hapusKatalog(st, cfg, id) { Object.keys(st.rows).forEach(k => { st.rows[k] = (st.rows[k] || []).filter(r => r._cid !== id); }); }
};
const tombolUbahNama = x => `<button type="button" class="fl-ikon" data-fla="nm-ubah" data-flx="${esc(x)}" aria-label="Ubah layanan" title="Ubah nama layanan">${IKON_PENSIL}</button>`;
const adaHarga = (r, kol) => kol.some(k => k.num && ada(num(r[k.k])) && num(r[k.k]) > 0);
/* Lini berformulir centang (Depo): layanan ikut penawaran bila dicentang (r.on) dan berharga. Draf lama tanpa r.on: ikut bila berharga (sama seperti sebelumnya). */
const rowAktif = (r, kol) => r.on !== undefined ? !!r.on : adaHarga(r, kol);
const barisTerisi = (r, kol) => rowAktif(r, kol) && adaHarga(r, kol);

/* ---------- susunan dan kolom buatan (formulir centang) ---------- */
const MAKS_KOL = 3;   /* lebih dari lima kolom tidak terbaca di A4 */
/* st.urut boleh memuat id blok buatan (teks) di antara indeks blok bawaan; tanpa id (draf lama) blok buatan tetap di bawah */
const urutCampur = (cfg, st) => { const semua = [...cfg.bagian.map((_, i) => i), ...blokXAda(st).map(b => b.id)], u = (st.urut || []).filter(k => semua.includes(k)); return [...u, ...semua.filter(k => !u.includes(k))]; };
const urutBlok = (cfg, st) => urutCampur(cfg, st).filter(k => typeof k === 'number');
const susunCampur = (cfg, st, blok) => {
  const u = urutCampur(cfg, st); let n = 0;   /* sort stabil: catatan tetap menempel di bawah tabelnya */
  return blok.slice().sort((a, b) => u.indexOf(a._u) - u.indexOf(b._u)).map(({ _u, ...b }) => b.huruf ? { ...b, huruf: huruf(n++) } : b);
};
const judulKolom = (st, bi) => (st.judulKol || {})['b' + bi] || {};
const kolTambahan = (st, bi) => (st.kolX || {})['b' + bi] || [];
const tanpaRp = s => String(s).replace(/\s*\(Rp\)\s*$/i, '');
/* angka polos diberi pemisah ribuan; teks (termasuk "1.5" atau "007") dibiarkan */
const nilaiKol = v => { const s = String(v ?? '').trim(); return /^([1-9]\d*|[1-9]\d{0,2}(\.\d{3})+)$/.test(s) ? angkaDok(num(s)) : s; };
const IKON_GESER = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
const peganganGeser = (jenis, x, nama) => `<button type="button" class="fl-grip" data-geser="${jenis}" data-x="${esc(x)}" aria-label="Geser ${esc(nama)} (atau panah atas, bawah)" title="Tekan lalu geser untuk mengurutkan">${IKON_GESER}</button>`;

/* ---------- DEPO CONTAINER ---------- */
const kolUkuran = (adm) => [{ k: 'uraian', nama: 'Uraian', tetap: true, ph: 'Nama layanan' }, { k: 'satuan', nama: 'Satuan', tetap: true, ph: 'per kontainer' },
  ...(adm ? [{ k: 'h20', nama: 'Harga satu untuk 20 ft dan 40 ft (Rp)', num: true }] : [{ k: 'h20', nama: '20 ft (Rp)', num: true }, { k: 'h40', nama: '40 ft (Rp)', num: true }]),
  { k: 'ket', nama: 'Keterangan', ph: 'Opsional' }];
const brs = (uraian, satuan, ket = '') => ({ uraian, satuan, h20: '', h40: '', ket });
/* Fee administrasi (blok B Depo saja, 9 Nov 2026): satu tarif per invoice, tampil satu sel rata tengah di PDF dan satu kolom di formulir */
const NAMA_FEE = ['Fee administrasi', 'Biaya administrasi', 'Adm'];
const satuTunggal = (b, r) => !!b.tunggal && (!!r._fee || NAMA_FEE.includes(r.uraian));
const LINI = {};
/* Harga jual rekomendasi bawaan template Depo (tabel tarif dari tim, 4 Nov 2026): [20 ft, 40 ft]; satu angka = satu tarif (per invoice). Master bisa mengubahnya di Pengaturan > Template lini Depo (PENG.rekJual). */
const REK_DEPO = { 'Storage Container Dry': [60000, 70000], 'Storage Container DG': [80000, 100000], 'Storage Container Reefer': [70000, 100000], 'Storage Empty': [40000, 50000],
  'LOLO FULL': [400000, 500000], 'LOLO EMPTY': [300000, 400000], 'DEPO SHIFTING': [100000, 200000], 'Plugging & Monitoring': [850000, 1200000], 'Fee administrasi': [60000],
  'Container to Truck': [2200000, 2500000], 'Container to Container': [4400000, 5000000], 'Reworks Container / Behandle': [2200000, 2500000], 'Terminal Peti Kemas / Depo': [700000, 800000], 'Extra Moving (Fumigasi Area)': [700000, 700000] };
const rekAwalDari = tabel => Object.fromEntries(Object.entries(tabel).flatMap(([n, t]) => t.map((v, i) => [kunciMin(n, { ukuran: i ? '40ft' : '20ft' }), v])));
LINI.depo = {
  key: 'depo', mesin: 'tabel', liniKey: 'depo', rekAwal: rekAwalDari(REK_DEPO), sembunyiMin: true, nama: 'Depo Container', judul: 'Penawaran Tarif Depo Container',
  ket: 'Centang layanan yang ditawarkan, lalu isi harga 20 ft dan 40 ft. Tarif minimum (modal + markup) tampil di bawah kotak harga.',
  saranJual: true, kartuHp: true, tarifMinimum: true, centang: true,
  bagian: [
    { judul: 'A. Storage', sub: 'Penyimpanan kontainer', kolom: kolUkuran(), baris: [brs('Storage Container Dry', 'per hari'), brs('Storage Container DG', 'per hari'), brs('Storage Container Reefer', 'per hari'), brs('Storage Empty', 'per hari')] },
    { judul: 'B. Handling', sub: 'Lift on dan lift off', tunggal: true, kolom: kolUkuran(), baris: [brs('LOLO FULL', 'per container'), brs('LOLO EMPTY', 'per container'), brs('DEPO SHIFTING', 'per container'), brs('Plugging & Monitoring', 'per hari / per container'), brs('Fee administrasi', 'per invoice')] },
    { judul: 'C. Stripping / Stuffing', sub: 'Bongkar dan muat kontainer', kolom: kolUkuran(), baris: [brs('Container to Truck', 'per container'), brs('Container to Container', 'per container'), brs('Reworks Container / Behandle', 'per container'), brs('Pengambilan Sampel', 'per container', 'Buka pintu')] },
    { judul: 'D. Trucking REPO', sub: 'Pemindahan kontainer dari dan ke depo', kolom: kolUkuran(), baris: [brs('Terminal Peti Kemas / Depo', 'per container', 'Belum termasuk biaya gatepass pelabuhan yang berlaku'), { ...brs('Extra Moving (Fumigasi Area)', 'per container'), awalMati: true }] }
  ],
  modalSel: (r, k) => modalMR('depo', r.uraian, { ukuran: k.k === 'h40' ? '40ft' : k.k === 'h20' && r.h40 !== undefined ? '20ft' : undefined }),
  namaSel: (r, k) => `${r.uraian} ${k.k === 'h40' ? '40 ft' : '20 ft'}`,
  baris(st) {
    const out = [];
    urutBlok(this, st).forEach(bi => { const b = this.bagian[bi]; (st.off && st.off[bi] ? [] : (st.rows[bi] || []).map(r => barisEf(this, b, r))).filter(r => rowAktif(r, b.kolom)).forEach(r => b.kolom.filter(k => k.num && !(k.k === 'h40' && satuTunggal(b, r))).forEach(k => {
      const j = num(r[k.k]); if (!(j > 0)) return; const uk = b.kolom.some(z => z.k === 'h40') && !satuTunggal(b, r) ? (k.k === 'h40' ? '40 ft' : '20 ft') : '';
      out.push({ item: `${r.uraian}${uk ? ' ' + uk : ''}`, satuan: r.satuan || 'per kontainer', jual: j, modal: this.modalSel(r, k), min: minAktifCfg(this) ? tarifMinimum(this.liniKey, r.uraian, dimUkuran(b, k)) : null, desk: r.ket || '', bagian: tanpaHuruf(b.judul) });
    })); });
    return out;
  },
  /* Desain C (dipilih 3 Nov 2026): kartu per kelompok dengan lencana huruf; satuan dan keterangan jadi sub-baris di bawah nama layanan (tidak ada kolom Note);
     kolom 20 ft dan 40 ft berisi harga dengan awalan Rp. Kelas isl-kartu hanya untuk dokumen baru: dokumen yang sudah terbit dibekukan dengan susunan lama. */
  dok(st) {
    const blok = []; let n = 0;
    urutBlok(this, st).forEach(bi => {
      const b = this.bagian[bi];
      if (st.off && st.off[bi]) return;
      const rows = (st.rows[bi] || []).map(r => barisEf(this, b, r)).filter(r => barisTerisi(r, b.kolom)); if (!rows.length) return;
      const jk = judulKolom(st, bi), kx = kolTambahan(st, bi).filter(c => rows.some(r => nilaiKol((r.x || {})[c.id])));
      const jd = (v, h, hEn) => { const t = String(v || '').trim(); return t && t !== h ? { h: t } : { h, ...(hEn ? { hEn } : {}) }; };
      const isiX = r => kx.map(c => ({ v: nilaiKol((r.x || {})[c.id]) || '—' }));
      const sub = r => r.satuan || '';   /* catatan dicetak di bawah tabelnya, terpisah dari satuan (disetujui 2 Jan 2027) */
      blok.push({ jenis: 'tabel', q2: true, kelas: 'isl-kartu isl-kartu--dep g-b g-2', headSendiri: true, huruf: huruf(n++), cap: tanpaHuruf(judulTampil(st, bi, b)), sub: b.sub, _u: bi, kolom: [{ ...jd(jk.uraian, 'Nama layanan', 'Service name'), w: 280, a: 'l' }, { ...jd(jk.h20, '20 ft'), w: 203, a: 'r' }, { ...jd(jk.h40, '40 ft'), w: 203, a: 'r' }, ...kx.map(c => ({ h: String(c.h || '').trim(), w: 150, a: 'r' }))],
        baris: rows.map(r => ({ c: satuTunggal(b, r) ? [{ v: r.uraian, b: true, sat: sub(r) }, { v: hargaSel(r.h20), rp: true, rpSama: true, cs: 2, a: 'r' }, null, ...isiX(r)] : [{ v: r.uraian, b: true, sat: sub(r) }, { v: hargaSel(r.h20), rp: true }, { v: hargaSel(r.h40), rp: true }, ...isiX(r)] })) });
      const cat = rows.filter(r => String(r.ket || '').trim()).map(r => ({ k: r.uraian, v: String(r.ket).trim() }));
      if (cat.length) blok.push({ jenis: 'ctn', baris: cat, _u: bi });
    });
    return { blok, catatan: [], gaya3: true };   /* catatan "Kolom kosong (—) ..." dihapus di semua lini (4 Nov 2026) */
  },
  /* kalimat pembuka: daftar blok yang terbit (prototipe 14 Des: "tarif layanan depo container (storage, handling, stripping/stuffing, dan trucking REPO)") */
  rincianDok(st) {
    const NM = [['storage', 'storage'], ['handling', 'handling'], ['stripping/stuffing', 'stripping/stuffing'], ['trucking REPO', 'REPO trucking']], ada = urutBlok(this, st).map(bi => { const b = this.bagian[bi]; return (st.off && st.off[bi]) || !(st.rows[bi] || []).map(r => barisEf(this, b, r)).some(r => barisTerisi(r, b.kolom)) ? null : NM[bi]; }).filter(Boolean); if (!ada.length) return null;
    const g = (a, dan) => a.length > 1 ? `${a.slice(0, -1).join(', ')}, ${dan} ${a[a.length - 1]}` : a[0];
    return [`tarif layanan depo container (${g(ada.map(x => x[0]), 'dan')})`, `our container depot service rates (${g(ada.map(x => x[1]), 'and')})`];
  },
  cek(st) { const n = this.baris(st).length; return { galat: n ? [] : ['Isi minimal satu tarif depo.'], peringatan: [] }; }
};
/* multi drop (opsional): r.drop = titik drop sesudah tujuan; tarif titik di luar paket = isian per quotation (dropTarif), tanpa angka bawaan */
const dropTitik = r => (Array.isArray(r && r.drop) ? r.drop : []).map(x => String(x || '').trim()).filter(Boolean);
const rpDrop = (v, bhs) => 'Rp ' + Math.round(v).toLocaleString(bhs === 'en' ? 'en-US' : 'id-ID');
const skMultiDrop = (tarif, polos) => { const t = num(tarif) > 0 ? tarif : 0; return { teks: `Harga rute sudah mencakup titik pertama${polos ? '' : ' (tujuan)'}. Multi drop dihitung mulai titik ke-2: ${t ? `${rpDrop(t)} per titik tambahan` : 'biaya tambahan sesuai kesepakatan'}.`, en: `The route price covers the first point${polos ? '' : ' (destination)'}. Multi drop is charged from the 2nd point: ${t ? `${rpDrop(t, 'en')} per additional point` : 'an additional fee as agreed'}.` }; };
const fnMultiDrop = tarif => num(tarif) > 0 ? { jenis: 'fn', teks: `Titik drop di luar paket: ${rpDrop(tarif)} per titik tambahan.`, teksEn: `Drop points beyond the package: ${rpDrop(tarif, 'en')} per additional point.` } : null;
const hargaSel = v => (ada(num(v)) && num(v) > 0) ? angkaDok(num(v)) : '—';

/* ---------- TRAILER ---------- */
const PICKUP_OPSI = ['Pelabuhan Tanjung Priok', 'Pelabuhan Patimban'];
/* baris satu blok. Blok yang digabung (gabungKe) tidak punya baris sendiri; barisnya ikut blok induknya. */
const rowsBlok = (cfg, st, bi) => {
  const b = cfg.bagian[bi]; if (b.gabungKe !== undefined) return [];
  const anak = cfg.bagian.map((x, j) => (x.gabungKe === bi && !(st.off && st.off[j]) ? (st.rows[j] || []) : [])).flat();
  return denganRef(lokasiKartu([...(st.rows[bi] || []), ...anak]), b);
};
/* UI kartu per lokasi: baris dengan g sama satu kartu. Lokasi hanya diisi di baris kepala (pertama); baris buntut lain mewarisinya. Baris tanpa g (draf lama) berdiri sendiri. */
const gidBaru = () => 'g' + Math.random().toString(36).slice(2, 8);
const kunciKartu = (r, i) => r.g || ('_' + i);
function lokasiKartu(rows) {
  const kepala = new Map(); rows.forEach((r, i) => { const k = kunciKartu(r, i); if (!kepala.has(k)) kepala.set(k, r); });
  return rows.map((r, i) => { const h = kepala.get(kunciKartu(r, i)); return h === r ? { ...r, _kartu: true } : { ...r, rute: h.rute, drop: h.drop, ket: r.ket || '' }; });
}
function kelompokKartu(rows) { const m = new Map(); rows.forEach((r, i) => { const k = kunciKartu(r, i); (m.get(k) || m.set(k, []).get(k)).push(i); }); return [...m.entries()].map(([key, idx]) => ({ key, idx })); }
/* domestik: satu baris per rute (asal – tujuan), tanpa kolom Pick up */
const kolRepo = () => kolDomestik().map(k => k.k === 'rute' ? { ...k, nama: 'Rute REPO (asal – tujuan, bebas diisi)', ph: 'Depo Cikarang – Gudang Cibitung' } : k);
const kolBuntut = () => ({ k: 'bnt', nama: 'Sasis', ph: 'Skeleton (standar)', default: '', opsi: Object.values(BUNTUT) });
const kolDomestik = () => [{ k: 'rute', nama: 'Rute (2 sampai 3 titik, bebas diisi)', ph: 'Jakarta – Surabaya – Bandung' }, { k: 'h20', nama: '20 ft per trip (Rp)', num: true }, { k: 'h40', nama: '40 ft per trip (Rp)', num: true }, { k: 'h45', nama: '45 ft per trip (Rp)', num: true }, kolBuntut(), { k: 'ket', nama: 'Keterangan (opsional)', ph: 'Opsional' }];
/* ekspor dan impor: tabel berisi lokasi gudang, 20 ft, 40 ft, dan keterangan. Lokasi penentu tarif adalah port berlaku (di atas tabel). */
const kolTrailer = () => [{ k: 'rute', nama: 'Lokasi gudang', ph: 'Cikarang' },
  { k: 'h20', nama: '20 ft per trip (Rp)', num: true }, { k: 'h40', nama: '40 ft per trip (Rp)', num: true }, { k: 'h45', nama: '45 ft per trip (Rp)', num: true }, kolBuntut(), { k: 'ket', nama: 'Keterangan (opsional)', ph: 'Opsional' }];
/* sasis per baris: teks bebas dari daftar pilihan; kosong berarti Skeleton (data lama 'Rangka' tetap dikenali). Kunci dicocokkan dari nama (Skeleton, Flatbed, Lowbed, Dolly); teks lain jadi kelompok sendiri. */
const kunciBuntut = t => { const x = String(t || '').trim().toLowerCase(); if (!x) return 'rangka'; if (/^(rangka|skeleton|chassis|chasis)\b/.test(x)) return 'rangka'; return Object.keys(BUNTUT).find(k => k === x || BUNTUT[k].toLowerCase() === x) || ('lain:' + String(t).trim()); };
const URUT_BNT = Object.keys(BUNTUT);
const buntutDipakai = st => { const o = new Set(); Object.values(st.rows || {}).flat().forEach(r => { const k = kunciBuntut(r.bnt); if (BUNTUT[k] && (r.h20 || r.h40 || r.h45)) o.add(k); }); return [...o]; };
/* rute domestik ditulis bebas; pemisah (-, –, >, →) diseragamkan jadi panah supaya rapi di PDF */
const rapiRute = t => String(t || '').trim().replace(/\s*→\s*|\s+[-–—>]+\s+/g, ' → ');
/* Daftar tujuan gudang Import dan Export beserta harga jual referensi (20 ft, 40 ft; buntut Rangka). Referensi saja: dipakai otomatis di PDF bila kolom harga dikosongkan (logika harga referensi Customs Clearance).
   Bila Master Rate punya tarif vendor yang lebih tinggi untuk lokasi dan ukuran yang sama, referensinya naik mengikuti tarif minimum dari vendor itu. Daftar dari pemilik (4 Nov 2026); angka biru di sumbernya tidak dipakai. */
const TRL_REF_EI = [
  ['Ancol', 1600000, 1700000],
  ['Cilincing', 1600000, 1700000],
  ['Marunda', 1600000, 1700000],
  ['Bandengan', 1800000, 1900000],
  ['Pondok Ungu', 1800000, 1900000],
  ['Cakung', 1700000, 1800000],
  ['Pulo Gadung', 1650000, 1750000],
  ['Cibitung', 2200000, 2300000],
  ['Cikarang', 2200000, 2300000],
  ['Karawang', 2400000, 2500000],
  ['Gunung Putri', 2250000, 2350000],
  ['Caringin', 2400000, 2500000],
  ['Cilengsi', 2250000, 2350000],
  ['Karawaci', 2300000, 2400000],
  ['Serpong', 2300000, 2400000],
  ['BSD, Tanam Tekno', 2400000, 2500000],
  ['Bitung', 2400000, 2500000],
  ['Pasar Kemis', 2200000, 2300000],
  ['Jatiuwung/Jatake', 2300000, 2400000],
  ['Cikupa', 2350000, 2450000],
  ['Tigaraksa', 2600000, 2700000],
  ['Balaraja', 2700000, 2800000],
  ['Daan Mogot', 2050000, 2150000],
  ['Cengkareng', 1900000, 2000000],
  ['Kalideres', 2100000, 2200000],
  ['Jurumudi', 2150000, 2250000],
  ['Kapuk Kamal', 2050000, 2150000],
  ['Dadap', 2250000, 2350000],
  ['Cikande', 2800000, 2900000],
  ['Serang', 2850000, 2950000],
  ['Cilegon', 3900000, 4000000],
  ['Merak', 4100000, 4200000],
  ['Cikampek', 2600000, 2700000],
  ['Cibinong', 2300000, 2400000],
  ['Sentul/Bogor', 2400000, 2500000],
  ['Purwakarta', 3000000, 3100000],
  ['Subang', 3200000, 3300000],
  ['Cirebon/Majalengka', 4400000, 4500000],
  ['Bandung', 4000000, 4100000],
  ['Sukabumi', 3500000, 3600000],
  ['Berebes', 5400000, 5500000]
];
const TRL_REF = new Map(TRL_REF_EI.map(([n, a, b]) => [normT(n), [a, b]]));
const bakuBuntut = r => kunciBuntut(r.bnt) === 'rangka';
const headTronton = r => r.hd === 'tronton';   /* Engkel = bawaan, tidak ditulis */
const SASIS_BERAT = ['flatbed', 'lowbed', 'dolly'];
function refTrailer(nama, ukuran) {
  const e = TRL_REF.get(normT(nama)); if (!e) return null;
  const dasar = ukuran === '40ft' ? e[1] : e[0], v = tarifMinimum('trucking_trailer', nama, { ukuran });
  return ada(v) && v > dasar ? v : dasar;
}
/* ukuran kontainer yang tampil di isian, tabel, dan PDF; 45 ft mati dari awal. Angka 0 yang diketik = sengaja strip. */
const UKR_TRL = ['h20', 'h40', 'h45'], nmUkr = k => `${k.slice(1)} ft`;
const ukrAktif = (st, k) => (st.ukr && st.ukr[k] !== undefined) ? st.ukr[k] !== false : k !== 'h45';
const ukrTrl = st => UKR_TRL.filter(k => ukrAktif(st, k));
/* harga kosong pada baris buntut standar di blok berdaftar referensi diisi harga referensi (dipakai PDF dan perhitungan, bukan isian formulir) */
function denganRef(rows, b) {
  if (!b.refLokasi) return rows;
  return rows.map(r => { if (!bakuBuntut(r)) return r; const o = { ...r }; ['h20', 'h40'].forEach(k => { if (tanpaIsi(r[k])) { const v = refTrailer(r.rute, k === 'h40' ? '40ft' : '20ft'); if (v) o[k] = v; } }); return o; });
}
/* ada titik drop pada blok Domestik yang tampil? */
const adaDropTrl = st => LINI.trucking_trailer.bagian.some((b, bi) => b.multiDrop && !(st.off && st.off[bi]) && (st.rows[bi] || []).some(r => dropTitik(r).length));
LINI.trucking_trailer = {
  key: 'trucking_trailer', mesin: 'tabel', liniKey: 'trucking_trailer', nama: 'Trailer', judul: 'Penawaran Tarif Trucking Trailer',
  saranJual: true, tarifMinimum: true,
  /* tarif minimum: cocokkan lokasi gudang (tujuan/zona) dan ukuran kolom (20/40 ft) ke tarif vendor Trailer di Master Rate. Hanya buntut Rangka (standar), sama seperti harga referensi. */
  minSpek: (b, r, k) => k.k !== 'h45' && String(r.rute || '').trim() && bakuBuntut(r) ? { nama: r.rute, dim: { ukuran: k.k === 'h40' ? '40ft' : '20ft' } } : null,
  resolusi: lokasiKartu,   /* baris satu kartu mewarisi lokasi dari baris kepala (dipakai panel tarif minimum) */
  ket: 'Blok Import dan Export, REPO, dan Domestik (blok tanpa harga tidak tercetak). 20, 40, dan 45 ft per trip (dipilih per penawaran), sasis per baris harga.',

  opsiAwal: { port: 'Tanjung Priok, Jakarta', dropTarif: '' },
  refJual: refTrailer,   /* penanda: ada harga referensi, jadi pop-up konfirmasi sebelum pratinjau/terbitkan berlaku */
  htmlBawah(st) { return htmlTruk(st) + htmlKalkulator(); },
  bagian: [
    { judul: 'A. Import dan Export', sub: 'Berlaku untuk impor dan ekspor', refLokasi: true, kolom: kolTrailer(), baris: [{ g: 'g0', rute: '', h20: '', h40: '', bnt: '', ket: '', _baru: true }] },
    { judul: 'B. REPO', sub: 'Pemindahan kontainer antar depo, gudang, atau pelabuhan. Rute bebas, tanpa port.', kolom: kolRepo(), baris: [{ g: 'g1', rute: '', h20: '', h40: '', bnt: '', ket: '', _baru: true }], rutaBebas: true },
    { judul: 'C. Domestik', sub: 'Satu baris per rute, harga 20 ft dan 40 ft. Tanpa port.', kolom: kolDomestik(), baris: [{ g: 'g2', rute: '', h20: '', h40: '', bnt: '', ket: '', _baru: true }], rutaBebas: true, multiDrop: true }
  ],
  htmlAtas(st) {
    const adaEI = !(st.off && st.off['0']);
    return `<div class="fl-kartu"><div class="fl-sub-h">Jenis pengiriman dan sasis</div>
      <div class="fl-mut">Import dan Export memakai port; Domestik memakai rute bebas tanpa port. Sasis Skeleton adalah standar dan tidak ditulis di PDF; hanya Tronton, Flatbed, Lowbed, atau Dolly yang tampil.</div>
      ${adaEI ? `<label class="fl-f"><span>Port berlaku (menentukan tarif impor dan ekspor)</span>${inpTeks('opsi.port', st.opsi.port, 'Tanjung Priok, Jakarta', 'list="fl-dl-port-trl"')}${datalist('fl-dl-port-trl', ['Tanjung Priok, Jakarta', 'Patimban, Subang', 'Tanjung Perak, Surabaya'])}</label>` : ''}
      ${adaDropTrl(st) ? `<label class="fl-f"><span>Tarif titik drop mulai titik ke-2 (Rp per titik tambahan, tampil di S&amp;K)</span>${inpAngka('opsi.dropTarif', st.opsi.dropTarif, '0')}</label>` : ''}</div>`;
  },
  /* desain disetujui 2 Jan 2027: desktop satu baris per lokasi (ikon sejajar isian); HP daftar ringkas, ketuk baris membuka lembar isian */
  htmlBlok(st, b, bi, kat) {
    const rows = st.rows[bi] || [], res = lokasiKartu(rows), ed = bisaEdit(), dom = !!b.rutaBebas, UK = ukrTrl(st), jk = judulKolom(st, bi), kx = kolTambahan(st, bi);
    const apa = dom ? 'rute' : 'lokasi', judul = tanpaHuruf(judulTampil(st, bi, b)), dis = ed ? '' : ' disabled';
    const nmK = k => String(jk[k] || '').trim() || nmUkr(k), nmR = String(jk.rute || '').trim() || (dom ? 'Rute' : 'Lokasi');
    const kolK = kk => b.kolom.find(z => z.k === kk);
    const phRef = (r, u, head) => { const v = b.refLokasi && bakuBuntut(r) ? refTrailer(head.rute, u) : null, si = v ? null : saranTrailerInfo(r.rute, u); return { ph: v ? fmt(v) : si ? fmt(si.v) : '0', si }; };
    const label = r => [headTronton(r) ? 'Tronton' : '', (k => k === 'rangka' ? '' : BUNTUT[k] || String(r.bnt).trim())(kunciBuntut(r.bnt))].filter(Boolean).join(' · ');
    const sel = (ri, r, head) => UK.map(kk => { const q = kk === 'h45' ? { ph: '0', si: null } : phRef(res[ri], `${kk.slice(1)}ft`, head);
      return `<div class="trl-h fl-kf" data-ukr="${kk}"><span class="trl-lb">${esc(nmK(kk))}</span>${inpAngka(`rows.${bi}.${ri}.${kk}`, r[kk], q.ph, `aria-label="${esc(nmK(kk))}" ` + attrRendah(this, b, res[ri], kolK(kk)) + titleSumber(q.si))}${tagUsang(q.si, !num(r[kk]))}${kk === 'h45' ? '' : htmlSaranSel(this, b, res[ri], kolK(kk), `${bi}.${ri}.${kk}`)}</div>`; }).join('')
      + kx.map(c => `<div class="trl-h"><span class="trl-lb">${esc(c.h || 'Kolom baru')}</span>${inpTeks(`rows.${bi}.${ri}.x.${c.id}`, (r.x || {})[c.id], 'Opsional', `data-ang="1" aria-label="${esc(c.h || 'Kolom baru')}"`)}</div>`).join('');
    const truk = (ri, r) => ed ? `<button type="button" class="trl-ik trl-truk${label(r) ? ' is-on' : ''}" data-fla="truk" data-flx="${bi}.${ri}" title="Head dan sasis" aria-label="Head dan sasis${label(r) ? ': ' + esc(label(r)) : ''}">${svgTruk(headTronton(r))}</button>` : '<span></span>';
    const hapus = (aksi, x, t) => ed ? `<button type="button" class="fl-x trl-x" data-fla="${aksi}" data-flx="${x}" title="${t}" aria-label="${t}">×</button>` : '<span></span>';
    const tr = t => window.ISLBahasa && window.ISLBahasa.terjemah ? window.ISLBahasa.terjemah(t) : t;   /* i18n melewati textarea */
    const area = (p, v, ph, kls, nama) => `<textarea class="${kls}" rows="${Math.max(1, Math.ceil(String(v || '').length / 24))}" data-fl="${p}" placeholder="${esc(tr(ph))}" aria-label="${esc(tr(nama))}" autocomplete="off"${dis}>${esc(v || '')}</textarea>`;
    const kartu = kelompokKartu(rows).map(({ key, idx }) => {
      const hi = idx[0], h = rows[hi], kunci = `${bi}|${esc(key)}`, buka = UI.trl === `${bi}|${key}`, drop = b.multiDrop && Array.isArray(h.drop) ? h.drop : [];
      const geser = ed ? peganganGeser('lok', `${bi}.${key}`, `${apa} ${h.rute || ''}`) : '<span></span>';
      const harga = (ri, r) => `<span class="trl-pr">${UK.map(kk => { const q = kk === 'h45' ? { ph: '0' } : phRef(res[ri], `${kk.slice(1)}ft`, h), isi = num(r[kk]) > 0; return `<span${isi ? '' : ' class="samar"'}><small>${esc(nmK(kk))}</small> ${isi ? esc(fmt(num(r[kk]))) : q.ph === '0' ? '—' : esc(q.ph)}</span>`; }).join('')}</span>`;
      const ringkas = `<button type="button" class="trl-isian" data-fla="trl-buka" data-flx="${kunci}" aria-label="Ubah ${apa} ${esc(h.rute || '')}" data-flo><span class="trl-nm"><b>${esc(h.rute || (dom ? 'Rute baru' : 'Lokasi baru'))}</b>${label(h) ? `<em>${esc(label(h))}</em>` : ''}${drop.filter(x => String(x).trim()).length ? `<small>+ ${drop.filter(x => String(x).trim()).length} titik drop</small>` : ''}${String(h.ket || '').trim() ? `<small>${esc(h.ket)}</small>` : ''}</span>${harga(hi, h)}<i aria-hidden="true">›</i>${idx.slice(1).map(ri => `<span class="trl-nm trl-sub">${esc(label(rows[ri]) || 'Skeleton')}</span>${harga(ri, rows[ri])}<i></i>`).join('')}</button>`;
      const sas = idx.slice(1).map(ri => `<div class="trl-ln trl-sas"><span></span><span class="trl-nmsas">${esc(label(rows[ri]) || 'Skeleton')}</span>${sel(ri, rows[ri], h)}<span class="trl-act">${truk(ri, rows[ri])}<span></span>${hapus('baris-hapus', `${bi}.${ri}`, 'Hapus baris sasis')}</span></div>`).join('');
      const dropUi = drop.map((t, n) => `<div class="trl-drop"><label><span>Titik drop ${n + 2}</span>${inpTeks(`rows.${bi}.${hi}.drop.${n}`, t, 'Kota titik drop')}</label>${hapus('drop-hapus', `${kunci}|${n}`, 'Hapus titik drop')}</div>`).join('');
      return `<div class="trl-rw${buka ? ' buka' : ''}" data-gsr="lok" data-gi="${hi}"><div class="trl-ringkas">${geser}${ringkas}</div>${buka ? '<button type="button" class="trl-tirai" data-fla="trl-tutup" tabindex="-1" aria-label="Tutup"></button>' : ''}<div class="trl-isi"${buka ? ' role="group"' : ''}>
        <div class="trl-ln">${geser}<div class="trl-kotak"><div>${area(`rows.${bi}.${hi}.rute`, h.rute, (kolK('rute') || {}).ph || '', 'trl-rute', nmR)}<span class="trl-tag" data-flo>${esc(label(h))}</span></div>${area(`rows.${bi}.${hi}.ket`, h.ket, '+ catatan (opsional)', 'trl-cat', 'Catatan (opsional)')}</div>${sel(hi, h, h)}<span class="trl-act">${truk(hi, h)}${ed ? `<button type="button" class="trl-ik trl-sasplus" data-fla="buntut-tambah" data-flx="${kunci}" title="Tambah harga sasis lain di rute ini" aria-label="Tambah harga sasis lain">${SVG_SASIS_PLUS}<span>Harga sasis lain</span></button>` : '<span></span>'}${hapus('lokasi-hapus', kunci, `Hapus ${apa} beserta semua sasisnya`)}</span></div>
        ${sas}${dropUi}${ed && b.multiDrop ? `<div class="trl-ln2"><button type="button" class="fl-tambah fl-tambah--kecil" data-fla="drop-tambah" data-flx="${kunci}">+ Titik drop</button></div>` : ''}<button type="button" class="mr-btn mr-btn--utama trl-selesai" data-fla="trl-tutup">Selesai</button></div></div>`;
    }).join('');
    const kolom = ed ? `<div class="trl-kol"><span></span>${inpTeks(`judulKol.b${bi}.rute`, jk.rute, dom ? 'Rute' : 'Lokasi', `class="trl-kj" aria-label="Judul kolom ${apa}"`)}${UK.map(kk => `<span class="trl-kh">${inpTeks(`judulKol.b${bi}.${kk}`, jk[kk], `${nmUkr(kk)} (Rp)`, `aria-label="Judul kolom ${nmUkr(kk)}"`)}<button type="button" class="fl-x" data-fla="ukr-trl" data-flx="${kk}" title="Sembunyikan kolom ${nmUkr(kk)}" aria-label="Sembunyikan kolom ${nmUkr(kk)}">×</button></span>`).join('')}${kx.map((c, j) => `<span class="trl-kh">${inpTeks(`kolX.b${bi}.${j}.h`, c.h, 'Kolom baru', 'aria-label="Judul kolom tambahan"')}<button type="button" class="fl-x" data-fla="kol-hapus" data-flx="${bi}.${j}" title="Hapus kolom" aria-label="Hapus kolom">×</button></span>`).join('')}<span class="trl-act"></span></div>` : '';
    const tb = (aksi, x, t) => `<button type="button" class="fl-tambah fl-tambah--kecil" data-fla="${aksi}" data-flx="${x}">${t}</button>`;
    const kaki = ed ? `<div class="trl-kaki">${tb('baris-tambah', bi, `+ Tambah ${apa}`)}${kx.length < MAKS_KOL ? tb('kol-tambah', bi, '+ Tambah kolom') : ''}${UKR_TRL.filter(k => k !== 'h45' && !UK.includes(k)).map(k => tb('ukr-trl', k, `+ Kolom ${nmUkr(k)}`)).join('')}${b.refLokasi ? tb('isi-ref', bi, 'Isi semua tujuan gudang (rekomendasi)') : ''}</div>${b.refLokasi ? `<div class="fl-mut">${TRL_REF_EI.length} tujuan. Harga yang dikosongkan memakai harga referensi (tampil transparan) dan ikut ke PDF.</div>` : ''}` : '';
    const urut = urutBlok(this, st).filter(i => !(st.off && st.off[i]));
    return `<section class="trl-blok" data-gsr="blok" data-gi="${bi}" style="--n:${UK.length + kx.length}"><div class="trl-kpl"><span class="trl-bd" data-flo>${huruf(urut.indexOf(bi))}</span><div class="trl-jd">${ed ? inpTeks(`judulBlok.${bi}`, judul, tanpaHuruf(b.judul), 'class="fl-u" aria-label="Nama blok"') : `<b>${esc(judul)}</b>`}${b.sub ? `<small>${esc(b.sub)}</small>` : ''}</div>${ed && urut.length > 1 ? peganganGeser('blok', bi, `blok ${judul}`) : ''}${tombolHapusBlok(bi, MESIN.tabel)}</div>
      ${kat}${kolom}${kartu || `<div class="fl-mut" style="text-align:center;padding:10px">Belum ada ${apa}. Klik “+ Tambah ${apa}”.</div>`}${kaki}</section>`;
  },
  baris(st) {
    const out = [];
    urutBlok(this, st).forEach(bi => { const b = this.bagian[bi]; (st.off && st.off[bi] ? [] : rowsBlok(this, st, bi)).forEach(r => ukrTrl(st).forEach(k => {
      const j = num(r[k]); if (!(j > 0)) return;
      const bk = kunciBuntut(r.bnt), sp = minSpek(this, b, r, { k }), mn = sp && minAktifCfg(this) ? tarifMinimum(this.liniKey, sp.nama, sp.dim) : null;
      out.push({ item: `Trailer ${tanpaHuruf(b.judul)}: ${r.rute || '—'}${(tg => tg.length ? ' [' + tg.join(', ') + ']' : '')([headTronton(r) ? 'Head Tronton' : '', bk === 'rangka' ? '' : (BUNTUT[bk] || r.bnt)].filter(Boolean))} (${nmUkr(k)})`, satuan: 'per trip', jual: j, modal: null, min: mn, desk: r.ket || '', bagian: tanpaHuruf(b.judul) });
    })); });
    return out;
  },
  /* tampilan disetujui 2 Jan 2027: kartu seperti Depo; head/sasis sebaris dengan nama rute, catatan di bawahnya; satu baris per sasis */
  dok(st) {
    const blok = [], port = String(st.opsi.port || '').trim().split(',')[0].trim(), UK = ukrTrl(st); let n = 0;
    const urutB = r => URUT_BNT.indexOf(kunciBuntut(r.bnt)) + 1 || 99;
    urutBlok(this, st).forEach(bi => {
      const b = this.bagian[bi];
      const rows = st.off && st.off[bi] ? [] : rowsBlok(this, st, bi).filter(r => UK.some(k => num(r[k]) > 0)); if (!rows.length) return;
      const dom = !!b.rutaBebas, jk = judulKolom(st, bi), kx = kolTambahan(st, bi).filter(c => rows.some(r => nilaiKol((r.x || {})[c.id]))), grup = new Map(), baris = [], rute = [];
      rows.forEach(r => { const nm = dom ? (rapiRute(r.rute) || '—') : (String(r.rute || '').trim() || '—'), k = nm.toLowerCase(); (grup.get(k) || grup.set(k, { nm, rs: [] }).get(k)).rs.push(r); });
      [...grup.values()].forEach(g => g.rs.slice().sort((x, y) => urutB(x) - urutB(y)).forEach(r => {
        const k = kunciBuntut(r.bnt), md = b.multiDrop ? dropTitik(r).map(rapiRute) : [], ch = dom ? [...g.nm.split(' → ').filter(Boolean), ...md] : [g.nm];
        const via = ch.slice(1, -1), lb = [headTronton(r) ? 'Tronton' : '', k === 'rangka' ? '' : BUNTUT[k] || String(r.bnt).trim()].filter(Boolean).join(' · ');
        const nama = { v: ch.length > 1 ? `${ch[0]} → ${ch[ch.length - 1]}` : ch[0] || '—', b: true, sat: lb, via: via.join(', '), cat: String(r.ket || '').trim() };
        /* lebih dari 6 titik: baris tetap pendek, rute lengkap di lampiran bawah tabel */
        if (via.length > 6) { const h = 'ABCDEFGHIJ'[rute.length] || String(rute.length + 1); rute.push({ h, v: ch.join(' → ') }); nama.via = `${via.length} titik (rute ${h})`; nama.viaEn = `${via.length} points (route ${h})`; }
        baris.push({ c: [nama, ...UK.map(kk => { const v = hargaSel(r[kk]); return { v, rp: v !== '—', a: 'r' }; }), ...kx.map(c => ({ v: nilaiKol((r.x || {})[c.id]) || '—', a: 'r' }))] });
      }));
      const nk = UK.length + kx.length, w = Math.min(203, Math.floor(406 / nk)), jd = (v, h, hEn) => String(v || '').trim() ? { h: String(v).trim() } : { h, ...(hEn ? { hEn } : {}) };
      /* REPO dan Domestik cukup judul bloknya (koreksi pemilik 26 Des 2026) */
      const sub = dom ? '' : port ? `${b.sub} · port ${port}` : b.sub;
      const kolom = [{ ...jd(jk.rute, dom ? 'Rute' : 'Lokasi', dom ? 'Route' : 'Location'), w: 686 - w * nk, a: 'l' }, ...UK.map(kk => ({ ...jd(jk[kk], `${kk.slice(1)} FT`), w, a: 'r' })), ...kx.map(c => ({ h: String(c.h || '').trim(), w, a: 'r' }))];
      blok.push({ jenis: 'tabel', q2: true, alir: true, headSendiri: true, kelas: `isl-kartu isl-kartu--dep isl-kartu--trl g-b${nk === 2 || nk === 3 ? ` g-${nk}` : ''}`, huruf: huruf(n++), cap: tanpaHuruf(judulTampil(st, bi, b)), sub, kolom, baris });
      if (rute.length) blok.push({ jenis: 'dzn', baris: [], rute });
    });
    return { blok, info: [], catatan: [], gaya3: true };
  },
  /* kalimat pembuka mengikuti blok yang terbit: "untuk layanan A, B, dan C" */
  rincianDok(st) {
    const ada = urutBlok(this, st).map(bi => (st.off && st.off[bi]) || !rowsBlok(this, st, bi).some(r => ukrTrl(st).some(k => num(r[k]) > 0)) ? null : tanpaHuruf(judulTampil(st, bi, this.bagian[bi]))).filter(Boolean); if (!ada.length) return null;
    const EN = { 'Import dan Export': 'Import and Export', 'Domestik': 'Domestic' }, gabung = (a, dan) => a.length > 1 ? `${a.slice(0, -1).join(', ')}, ${dan} ${a[a.length - 1]}` : a[0];
    return [`tarif trucking trailer per trip untuk layanan ${gabung(ada, 'dan')}`, `our trucking trailer rates per trip for ${gabung(ada.map(x => EN[x] || x), 'and')} services`];
  },
  tnc(st) { const sk = skTipeMaster('trucking_trailer'); return [...buntutDipakai(st).map(k => ({ judul: `Syarat dan ketentuan tipe sasis ${BUNTUT[k]}`, items: satuDua(sk[k]) })).filter(g => g.items.length), ...(adaDropTrl(st) ? [{ judul: 'Syarat dan ketentuan multi drop', items: [skMultiDrop(st.opsi.dropTarif)] }] : [])]; },
  cek(st) {
    const g = [], sk = skTipeMaster('trucking_trailer');
    if (!this.baris(st).length) g.push('Isi minimal satu tarif trailer.');
    buntutDipakai(st).filter(k => k !== 'rangka').forEach(k => { if (!satuDua(sk[k]).length) g.push(`S&K sasis ${BUNTUT[k]} belum diisi di Master Rate > Lini Bisnis > Trucking Trailer.`); });
    return { galat: g, peringatan: [] };
  },
  /* kolom tambahan berjudul "45 ft" = kolom harga 45 ft (jawaban pemilik 2 Jan 2027) */
  gantiKolom(path, st) {
    const m = /^kolX\.b(\d+)\.(\d+)\.h$/.exec(path); if (!m) return false;
    const [, bi, j] = m, k = kolTambahan(st, +bi)[+j]; if (!k || !/^\s*45\s*(ft|feet|kaki)\b/i.test(k.h)) return false;
    const rows = st.rows[bi] || [], isi = r => String((r.x || {})[k.id] || '').trim();
    if (rows.some(r => isi(r) && !/^[\d.]+$/.test(isi(r)))) { toast('Kolom 45 ft hanya untuk angka.', 'bahaya'); return false; }
    rows.forEach(r => { if (isi(r)) r.h45 = num(isi(r)); if (r.x) delete r.x[k.id]; });
    kolTambahan(st, +bi).splice(+j, 1); st.ukr = { ...st.ukr, h45: true }; return true;
  },
  aksiKhusus(a, x, st) {
    if (a === 'ukr-trl') {
      if (ukrAktif(st, x) && ukrTrl(st).length < 2) { toast('Minimal satu ukuran harus aktif.'); return false; }
      st.ukr = { ...st.ukr, [x]: !ukrAktif(st, x) }; return true;
    }
    if (a === 'isi-ref') {
      const bi = String(x), pakai = (st.rows[bi] || []).filter(r => String(r.rute || '').trim() || num(r.h20) > 0 || num(r.h40) > 0 || num(r.h45) > 0), ada = new Set(lokasiKartu(pakai).map(r => normT(r.rute)).filter(Boolean));
      const baru = TRL_REF_EI.filter(([n]) => !ada.has(normT(n))).map(([n]) => ({ g: gidBaru(), rute: n, h20: '', h40: '', bnt: '', ket: '', _baru: true }));
      st.rows[bi] = [...pakai, ...baru]; toast(baru.length ? `<b>${baru.length} tujuan gudang ditambahkan.</b> Harga yang dikosongkan memakai harga referensi. Hapus kartu yang tidak ditawarkan.` : 'Semua tujuan gudang sudah ada.'); return true;
    }
    if (a === 'lokasi-hapus') { const [bi, key] = String(x).split('|'); st.rows[bi] = (st.rows[bi] || []).filter((r, i) => kunciKartu(r, i) !== key); UI.trl = UI.truk = null; return true; }   /* kunci baris bergeser: lembar lain jangan ikut terbuka */
    if (a === 'buntut-tambah') {
      const [bi, key] = String(x).split('|'), rows = st.rows[bi] || [], kel = kelompokKartu(rows).find(k => k.key === key); if (!kel) return false;
      const head = rows[kel.idx[0]]; if (!head.g) head.g = gidBaru();
      if (UI.trl === `${bi}|${key}`) UI.trl = `${bi}|${head.g}`;
      const dipakai = new Set(kel.idx.map(i => kunciBuntut(rows[i].bnt))), berikut = ['flatbed', 'lowbed', 'dolly'].find(k => !dipakai.has(k)) || '';
      rows.splice(kel.idx[kel.idx.length - 1] + 1, 0, { g: head.g, rute: '', h20: '', h40: '', bnt: berikut ? BUNTUT[berikut] : '', hd: head.hd || '', ket: '', _baru: true }); return true;
    }
    if (a === 'drop-tambah' || a === 'drop-hapus') {
      const [bi, key, n] = String(x).split('|'), rows = st.rows[bi] || [], kel = kelompokKartu(rows).find(k => k.key === key); if (!kel) return false;
      const head = rows[kel.idx[0]], dr = Array.isArray(head.drop) ? head.drop.slice() : [];
      if (a === 'drop-tambah') dr.push(''); else dr.splice(+n, 1);
      head.drop = dr; return true;
    }
    if (a === 'trl-buka') { UI.trl = String(x); return true; }
    if (a === 'trl-tutup') { UI.trl = null; return true; }
    if (a === 'truk') { UI.truk = String(x); return true; }
    if (a === 'truk-tutup') { UI.truk = null; return true; }
    if (/^truk-/.test(a)) {
      const [bi, ri] = String(UI.truk || '').split('.').map(Number), r = (st.rows[bi] || [])[ri]; if (!r) return false;
      if (a === 'truk-head') r.hd = x;
      else if (a === 'truk-sasis') r.bnt = x;
      else if (a === 'truk-reset') { r.hd = ''; r.bnt = ''; }
      else if (a === 'truk-lain') { const i = document.querySelector('#fl-root [data-trlsas]'), v = String((i && i.value) || '').trim(); if (!v) return false; r.bnt = v; }
      return true;
    }
    return false;
  }
};

const svgTruk = tronton => `<svg viewBox="0 0 28 23" width="24" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h14v14H7zM7 10h14M4 8h3M21 8h3"/><path d="M10 17v3M18 17v3${tronton ? 'M14 17v3' : ''}" stroke-width="3"/></svg>`;
const SVG_SASIS = { Skeleton: 'M3 9h48M3 13h48M10 9v4M20 9v4M32 9v4M44 9v4', Flatbed: 'M3 8h48v5H3z', Lowbed: 'M3 7h9v7h30V7h9', Dolly: 'M3 11h14M17 8h26v6H17z' };
const svgSasis = k => `<svg viewBox="0 0 54 22" width="48" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${SVG_SASIS[k]}"/><circle cx="16" cy="17" r="3"/><circle cx="40" cy="17" r="3"/></svg>`;
const SVG_SASIS_PLUS = '<svg viewBox="0 0 30 24" width="22" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 12h18v4H2zM24 3v9M19.5 7.5h9"/><circle cx="6" cy="19" r="2.4"/><circle cx="16" cy="19" r="2.4"/></svg>';
/* pop-up (desktop) atau lembar bawah (HP) untuk head truk dan sasis satu baris harga */
function htmlTruk(st) {
  const [bi, ri] = String(UI.truk || '').split('.').map(Number), r = ((st.rows || {})[bi] || [])[ri]; if (!r || !bisaEdit()) return '';
  const k = kunciBuntut(r.bnt), lain = k.startsWith('lain:') ? String(r.bnt).trim() : '';
  const pil = (aksi, x, on, svg, nama, bawaan) => `<button type="button" class="trl-pil${on ? ' is-on' : ''}" aria-pressed="${on}" data-fla="${aksi}" data-flx="${esc(x)}">${svg}<b>${esc(nama)}</b>${bawaan ? '<small>bawaan</small>' : ''}</button>`;
  return `<div class="trl-pop"><button type="button" class="trl-tirai" data-fla="truk-tutup" tabindex="-1" aria-label="Tutup"></button><div class="trl-pop__k" role="dialog" aria-modal="true" aria-label="Head dan sasis">
    <div class="trl-pop__h"><b>Head dan sasis</b><small>Bawaan tidak tercetak</small></div>
    <span class="trl-pop__j">Head truk</span><div class="trl-pils trl-pils--2">${pil('truk-head', '', !headTronton(r), svgTruk(false), 'Engkel', true)}${pil('truk-head', 'tronton', headTronton(r), svgTruk(true), 'Tronton')}</div>
    <span class="trl-pop__j">Sasis</span><div class="trl-pils">${Object.entries(BUNTUT).map(([kk, n]) => pil('truk-sasis', kk === 'rangka' ? '' : n, k === kk, svgSasis(n), n, kk === 'rangka')).join('')}</div>
    <label class="trl-pop__j" for="trl-sas">Sasis lain (ketik sendiri)</label><div class="trl-pop__lain"><input id="trl-sas" data-trlsas value="${esc(lain)}" placeholder="mis. Car carrier" autocomplete="off" maxlength="40"><button type="button" class="mr-btn mr-btn--utama" data-fla="truk-lain">Tambah</button></div>
    <div class="trl-pop__f"><button type="button" class="mr-btn" data-fla="truk-reset">Kembalikan bawaan</button><button type="button" class="mr-btn mr-btn--utama" data-fla="truk-tutup">Selesai</button></div></div></div>`;
}
if (typeof document !== 'undefined') document.addEventListener('keydown', ev => {
  const t = ev.target;
  if (ev.key === 'Escape' && (UI.truk || UI.trl) && rootEl()) { if (UI.truk) UI.truk = null; else UI.trl = null; gambarUlang(); return; }   /* fokus bisa sudah lepas sesudah gambar ulang */
  if (!dalamForm(t)) return;
  if (ev.key === 'Enter' && t.tagName === 'TEXTAREA' && t.closest('.trl-blok')) { ev.preventDefault(); t.blur(); }
  else if (ev.key === 'Enter' && t.dataset.trlsas !== undefined) { ev.preventDefault(); rootEl().querySelector('[data-fla="truk-lain"]').click(); }
});

/* ---------- SEWA UNIT: tiga tipe (lepas kunci, dengan driver, driver + operasional). Satu tipe per quotation (keputusan 23 Nov 2026).
   Uang jalan per rute kembali, hanya untuk tipe operasional (Variabel Cost). Deposit hanya lepas kunci, diisi manual. ---------- */
const SU_NAMA = { lepas: 'Lepas kunci', driver: 'Dengan driver', operasional: 'Driver + operasional' };
/* draf lama belum punya tipeSewa: ada tarif driver = dengan driver, selain itu lepas kunci */
const suTipe = st => { const o = st.opsi || {}; return SU_NAMA[o.tipeSewa] ? o.tipeSewa : (o.driverTampil !== 'tidak' && (st.rows[0] || []).some(r => num(r.driver) > 0) ? 'driver' : 'lepas'); };
const SU_DRV = ['driver', 'operasional'];
const SU_ZONA = st => [1, 2, 3].map(i => String((st.opsi || {})['zona' + i] || '').trim());
/* S&K bawaan = prototipe quotation seragam (19-20 Des 2026): daftar bernomor seri; butir dasar sama, tiap tipe menambah butirnya; teks master (skTipeMaster) tetap menggantikan seluruh daftar tipe itu */
const SU_VC_HARI = 7;   /* termin Variable Cost: bawaan prototipe (belum ada isian di formulir) */
const SU_DENDA = ' Pemakaian di luar area tanpa persetujuan dikenakan denda Rp 500.000 per hari.';
const SU_TAMBAH = {
  lepas: ['Pengemudi disediakan penyewa dan wajib memiliki SIM yang sesuai dengan jenis unit.', 'BBM, tol, dan parkir ditanggung penyewa; denda tilang dan pelanggaran lalu lintas selama masa sewa ditanggung penyewa.'],
  driver: ['Driver disediakan PT Indo Sukses Logistik (1 orang per unit); uang makan dan penginapan driver di luar kota ditanggung penyewa.', 'PT Indo Sukses Logistik hanya menyediakan unit dan driver; seluruh biaya operasional, antara lain BBM, tol, parkir, retribusi, dan biaya operasional lainnya, ditanggung penyewa.', 'Jam kerja driver Senin sampai Sabtu: Senin sampai Jumat sekitar 10 jam per hari, Sabtu setengah hari.', 'Kerja di luar jam kerja (lembur) dikenakan Rp 35.000 per jam.'],
  operasional: ['Driver disediakan PT Indo Sukses Logistik (1 orang per unit) dan unit dioperasikan sesuai rute yang disepakati.', 'Uang jalan (Variable Cost) mencakup BBM, tol, parkir, dan biaya operasional per rute; nilainya ditetapkan dari perhitungan yang disepakati bersama sebelum dimasukkan ke quotation, dan dapat berubah sewaktu-waktu atas kesepakatan kedua pihak.', 'Rute di luar daftar uang jalan dihitung dan disepakati terlebih dahulu sebelum kegiatan dilakukan.', `Tagihan dibuat terpisah: Fix Cost (sewa unit dan driver) ditagih per bulan sesuai termin di bawah; Variable Cost (uang jalan) ditagih sesuai rit yang dijalankan dan dibayar paling lambat ${SU_VC_HARI} hari setelah tagihan dan bukti kegiatan diterima.`]
};
const SU_ASURANSI = 'Asuransi kendaraan tidak termasuk (exclude); penyewa dapat mengasuransikan unit atas biaya sendiri.';
const SU_ASURANSI_INC = 'Asuransi unit sudah termasuk dalam tarif sewa.';
/* Booking fee opsional sesuai kesepakatan (bawaan tidak dipakai) */
const SU_BOOKING = 500000;
const suBooking = o => o.booking === 'ya' ? [`Booking fee sebesar Rp ${(num(o.bookingNom) || SU_BOOKING).toLocaleString('id-ID')} per unit dibayar saat pemesanan dan diperhitungkan sebagai bagian dari pembayaran sewa; apabila penyewa tidak jadi menyewa (batal), booking fee hangus.`] : [];
const SU_BOOKING_RE = /^Booking fee sebesar Rp [\d.]+ per unit dibayar saat pemesanan dan diperhitungkan sebagai bagian dari pembayaran sewa; apabila penyewa tidak jadi menyewa \(batal\), booking fee hangus\.$/;
/* Deposit dan area, asuransi, asuransi, dan kerusakan minor hanya Lepas kunci (asuransi "include" pilihan formulir tetap dicantumkan di semua tipe) */
const suSyarat = (t, o = {}) => {
  const area = String(o.area || '').trim() || 'yang disepakati', masa = String(o.masa || '').trim() || '12 bulan', lepas = t === 'lepas', inc = o.asuransi === 'include';
  return [`Tarif sewa pada tabel adalah tarif minimum per unit per bulan untuk masa sewa ${masa}.`,
    'Unit diserahkan dalam kondisi siap pakai dan dikembalikan dalam kondisi baik sesuai berita acara serah terima; perawatan berkala ditanggung PT Indo Sukses Logistik.',
    o.umum ? 'Muatan tidak boleh melebihi kapasitas maksimum unit; kelebihan muatan (overload), termasuk denda dan kerusakan yang timbul, menjadi tanggung jawab penyewa.' : 'Batas berat muatan (Ton) dan kubikasi (CBM) pada tabel adalah muatan maksimum per unit; kelebihan muatan (overload), termasuk denda dan kerusakan yang timbul, menjadi tanggung jawab penyewa.',
    ...(lepas ? [`Area pemakaian dibatasi di wilayah ${area}; pemakaian di luar area wajib mendapat persetujuan tertulis dari PT Indo Sukses Logistik.${SU_DENDA}`] : []),
    ...(lepas ? ['Deposit minimum 2 (dua) kali harga sewa per unit, dibayar sebelum serah terima unit dan dikembalikan di akhir masa sewa setelah dikurangi kewajiban yang belum diselesaikan. Apabila masa sewa tidak tercapai (pembatalan atau pengakhiran sepihak oleh penyewa), deposit hangus.'] : []),
    ...suBooking(o),
    ...(inc ? [SU_ASURANSI_INC] : lepas ? [SU_ASURANSI] : []),
    ...(lepas ? ['Kerusakan minor pada body atau panel dikenakan biaya Rp 500.000 per panel; kerusakan mayor diperbaiki sesuai estimasi bengkel dan ditanggung penyewa.'] : []),
    'Kehilangan unit, kelengkapan, atau komponen ditanggung penyewa sebesar nilai penggantian.',
    ...SU_TAMBAH[t],
    'Tarif belum termasuk PPN dan pajak yang timbul. Perubahan harga dapat terjadi apabila terdapat perubahan tarif vendor, BBM, atau kebijakan pemerintah.',
    'Pembayaran {topLini} hari setelah invoice dan bukti kegiatan diterima, melalui transfer ke Bank Mandiri, Account No. 120-001117384-1, a.n PT Indo Sukses Logistik. Keterlambatan pembayaran dikenakan denda administrasi 2% per bulan dari nilai tagihan.'];
};
FL.SU_SK = { lepas: suSyarat('lepas'), driver: suSyarat('driver'), operasional: suSyarat('operasional') };
const SU_KOL = [
  { k: 'tipe', nama: 'Tipe kendaraan', ph: 'CDD Long' }, { k: 'nopol', nama: 'Nopol', ph: 'B 9234 XYZ' }, { k: 'tahun', nama: 'Tahun', ph: '2022' }, { k: 'model', nama: 'Tipe box', ph: 'Box' }, { k: 'kub', nama: 'Kubikasi', ph: '20 m³' }, { k: 'tonase', nama: 'Tonase', ph: '4 ton' },
  { k: 'tarif', nama: 'Sewa per bulan (Rp)', num: true },
  { k: 'deposit', nama: 'Deposit (Rp)', num: true, u: ['lepas'] },
  { k: 'driver', nama: 'Driver / orang / bulan (Rp)', num: true, u: SU_DRV }, { k: 'jumlah', nama: 'Jumlah driver', ph: '1', u: SU_DRV },
  { k: 'ket', nama: 'Keterangan', ph: 'Include 1 driver' }
];
const SU_HDOK = { tipe: 'Tipe kendaraan', tahun: 'Tahun', model: 'Tipe box', kub: 'Kubikasi', tonase: 'Tonase', tarif: 'Sewa / bulan (Rp)', deposit: 'Deposit (Rp)', driver: 'Driver / orang (Rp)', ket: 'Keterangan' };
const SU_LEBAR = { tipe: 20, tahun: 9, model: 12, kub: 11, tonase: 11, tarif: 20, deposit: 18, driver: 20, ket: 22 };
/* nama blok yang ditampilkan: bisa diubah di formulir (st.judulBlok); nama asli dipakai untuk katalog */
const judulTampil = (st, bi, b) => ((st && st.judulBlok) || {})[bi] || b.judul;
LINI.sewa_unit = {
  key: 'sewa_unit', mesin: 'tabel', liniKey: 'sewa_unit', galeri: 'Foto unit', nama: 'Sewa Unit', judul: 'Penawaran Sewa Unit',
  saranJual: true, tarifMinimum: true,
  /* tarif minimum hanya untuk tarif sewa per bulan (bukan driver); cocokkan tipe unit ke tarif vendor Sewa Unit di Master Rate */
  minSpek: (b, r, k) => k.k === 'tarif' && String(r.tipe || '').trim() ? { nama: r.tipe, dim: {} } : null,
  ket: 'Pilih tipe sewa: lepas kunci, dengan driver, atau driver + operasional. Kolom dan syarat mengikuti tipe.',

  opsiAwal: { masa: '12 bulan', tipeSewa: 'lepas', booking: 'tidak', bookingNom: '', asuransi: 'exclude', area: '', zona1: '', zona2: '', zona3: '' },
  bagian: [
    { judul: 'Tarif sewa unit', kolom: SU_KOL, baris: [{ tipe: 'CDD Long', nopol: '', tahun: '', model: '', kub: '', tonase: '', tarif: '', deposit: '', driver: '', jumlah: '', ket: '', _baru: true }] },
    { judul: 'Uang jalan per rute', sub: 'Variabel Cost: tarif per rit, kolom zona opsional (mis. Kalijati, Wanasari)', tampil: st => suTipe(st) === 'operasional',
      kolom: [{ k: 'rute', nama: 'Rute', ph: 'Port Patimban – GD VF Subang – Depo Retur Patimban' }, { k: 'unit', nama: 'Tipe unit', ph: 'CDD Long' }, { k: 'z1', nama: 'Tarif per rit (Rp)', num: true }, { k: 'z2', nama: 'Zona 2', num: true }, { k: 'z3', nama: 'Zona 3', num: true }], baris: [{ rute: '', unit: '', z1: '', z2: '', z3: '', _baru: true }] },
  ],
  /* kolom yang tampil di formulir: sesuai tipe sewa; kolom tarif uang jalan memakai nama zona yang diisi */
  kolomB(st, b, bi) {
    if (bi === 0) { const t = suTipe(st); return b.kolom.filter(k => !k.u || k.u.includes(t)); }
    const z = SU_ZONA(st);
    return b.kolom.filter(k => !/^z\d$/.test(k.k) || k.k === 'z1' || z[+k.k[1] - 1]).map(k => /^z\d$/.test(k.k) ? { ...k, nama: `${z[+k.k[1] - 1] || 'Tarif per rit'} (Rp / rit)` } : k);
  },
  htmlAtas(st) {
    const t = suTipe(st), o = st.opsi || {};
    return `<div class="fl-grid2"><label class="fl-f"><span>Tipe sewa (satu per quotation)</span>${pilihan('opsi.tipeSewa', Object.entries(SU_NAMA), t)}</label><label class="fl-f"><span>Masa sewa</span>${inpTeks('opsi.masa', o.masa, '12 bulan', 'list="fl-dl-masa-su"')}${datalist('fl-dl-masa-su', ['1 bulan', '3 bulan', '6 bulan', '12 bulan'])}</label>
      <label class="fl-f"><span>Asuransi unit</span>${pilihan('opsi.asuransi', [['exclude', 'Exclude (belum termasuk)'], ['include', 'Include (sudah termasuk)']], o.asuransi || 'exclude')}</label><label class="fl-f"><span>Batas wilayah / area pemakaian</span>${inpTeks('opsi.area', o.area, 'Mis. Jabodetabek')}</label>
      <label class="fl-f"><span>Booking fee</span>${pilihan('opsi.booking', [['tidak', 'Tidak dipakai'], ['ya', 'Dipakai']], o.booking || 'tidak')}</label>${o.booking === 'ya' ? `<label class="fl-f"><span>Booking fee per unit (Rp)</span>${inpTeks('opsi.bookingNom', o.bookingNom, '500000', 'inputmode="numeric"')}</label>` : ''}</div>
      ${t === 'operasional' ? `<div class="fl-grid2"><label class="fl-f"><span>Nama zona uang jalan 1 (opsional)</span>${inpTeks('opsi.zona1', o.zona1, 'Mis. Kalijati')}</label><label class="fl-f"><span>Nama zona 2 (opsional)</span>${inpTeks('opsi.zona2', o.zona2, 'Mis. Wanasari')}</label><label class="fl-f"><span>Nama zona 3 (opsional)</span>${inpTeks('opsi.zona3', o.zona3, '')}</label></div>` : ''}`;
  },
  baris(st) {
    const out = [], t = suTipe(st), nmU = r => [r.tipe, r.model, r.tahun].filter(Boolean).join(' ');
    (st.rows[0] || []).forEach(r => {
      const j = num(r.tarif), d = num(r.driver), n = num(r.jumlah) || 1;
      const sp = minSpek(this, null, r, { k: 'tarif' });
      if (j > 0) out.push({ item: `Sewa unit ${nmU(r)}`, satuan: 'per bulan', jual: j, modal: null, min: sp && minAktifCfg(this) ? tarifMinimum(this.liniKey, sp.nama, sp.dim) : null, bagian: r.tipe || 'Sewa unit' });
      if (SU_DRV.includes(t) && j > 0 && d > 0) out.push({ item: `Driver ${r.tipe || ''}`.trim(), satuan: 'per orang per bulan', qty: n, jual: d, modal: null, bagian: r.tipe || 'Sewa unit' });
      if (t === 'lepas' && j > 0 && num(r.deposit) > 0) out.push({ item: `Deposit ${nmU(r)}`, satuan: 'per unit (dikembalikan)', jual: num(r.deposit), modal: null, bagian: r.tipe || 'Sewa unit' });
    });
    if (t === 'operasional') { const z = SU_ZONA(st); (st.rows[1] || []).forEach(r => ['z1', 'z2', 'z3'].forEach((k, i) => { if (String(r.rute || '').trim() && num(r[k]) > 0) out.push({ item: `Uang jalan ${r.rute}${z[i] ? ' (' + z[i] + ')' : ''}`, satuan: 'per rit', jual: num(r[k]), modal: null, bagian: 'Uang jalan' }); })); }
    return out;
  },
  /* baris kartu membulat, satuan di bawah angka: A. Tarif sewa unit (No, Tipe, [Nopol, Tahun, Ton, CBM], Tarif, [Deposit | Driver], Keterangan), B. Uang jalan per rute (tipe operasional) */
  dok(st) {
    const t = suTipe(st), op = t === 'operasional', dr = SU_DRV.includes(t), o = st.opsi || {}, units = (st.rows[0] || []).filter(r => num(r.tarif) > 0);
    const v = x => String(x || '').trim() || '—', harga = (x, sat) => ({ v: hargaSel(x), ...(num(x) > 0 ? { rp: true, sat } : {}), kotak: true, a: 'r' });
    const ada = (rows, k) => rows.some(r => String(r[k] || '').trim());
    /* Nopol, Tahun, Ton, CBM hanya tampil bila ada isinya; Keterangan mengambil sisa lebar 674 */
    const spek = [['Nopol', 'Plate no.', 'nopol', 78], ['Tahun', 'Year', 'tahun', 46], ['Ton', 'Ton', 'tonase', 40], ['CBM', 'CBM', 'kub', 40]].filter(x => ada(units, x[2]));
    const dp = t === 'lepas' && units.some(r => num(r.deposit) > 0);
    const kolom = [{ h: 'No', hEn: 'No', w: 28, a: 'c' }, { h: 'Tipe', hEn: 'Type', w: 90, a: 'c' }, ...spek.map(([h, hEn, , w]) => ({ h, hEn, w, a: 'c' })),
      { h: 'Tarif sewa', hEn: 'Rental rate', w: dp ? 126 : 140, a: 'c' }, ...(dp ? [{ h: 'Deposit', hEn: 'Deposit', w: 126, a: 'c' }] : []), ...(dr ? [{ h: 'Driver', hEn: 'Driver', w: 136, a: 'c' }] : [])];
    kolom.push({ h: 'Keterangan', hEn: 'Remarks', w: 674 - kolom.reduce((n, k) => n + k.w, 0), a: 'c' });
    const baris = units.map((r, i) => {
      const ket = [r.model, r.ket].map(x => String(x || '').trim()).filter(Boolean); if (dr && !/driver/i.test(ket.join(' '))) ket.push(`${num(r.jumlah) || 1} driver`);
      return { c: [String(i + 1), { v: v(r.tipe), b: true }, ...spek.map(x => v(r[x[2]])), harga(r.tarif, 'per bulan'), ...(dp ? [harga(r.deposit, 'per unit')] : []), ...(dr ? [harga(r.driver, 'per orang / bulan')] : []), { v: ket.join(', ') || '—', a: 'k c' }] };
    });
    const kls = 'isl-kartu su-t', blok = baris.length ? [{ jenis: 'tabel', q2: true, headSendiri: true, alir: true, kelas: kls, huruf: 'A', cap: judulTampil(st, 0, this.bagian[0]), sub: op ? 'Tarif tetap per unit' : 'Per unit', ...(op ? { tag: ['f', 'Fix Cost'] } : {}), kolom, baris }] : [];
    if (op) {
      const z = SU_ZONA(st), kz = ['z1', 'z2', 'z3'].filter((k, i) => i === 0 || z[i]), rute = (st.rows[1] || []).filter(r => String(r.rute || '').trim() && kz.some(k => num(r[k]) > 0)), tw = 116, adaUnit = ada(rute, 'unit');
      if (rute.length) blok.push({ jenis: 'tabel', q2: true, headSendiri: true, alir: true, kelas: kls, huruf: 'B', cap: judulTampil(st, 1, this.bagian[1]), sub: 'Per rit', tag: ['v', 'Variable Cost'],
        kolom: [{ h: 'No', hEn: 'No', w: 28, a: 'c' }, { h: 'Rute', hEn: 'Route', w: 674 - 28 - (adaUnit ? 96 : 0) - tw * kz.length, a: 'l' }, ...(adaUnit ? [{ h: 'Tipe unit', hEn: 'Unit type', w: 96, a: 'c' }] : []), ...kz.map((k, i) => ({ h: z[i] || 'Tarif', hEn: z[i] || 'Rate', w: tw, a: 'c' }))],
        baris: rute.map((r, i) => ({ c: [String(i + 1), { v: String(r.rute).trim(), b: true }, ...(adaUnit ? [v(r.unit)] : []), ...kz.map(k => harga(r[k], 'per rit'))] })) });
    }
    const ft = (st.foto || []).filter(f => f && f.src).slice(0, 6);
    return { blok, catatan: [], infoChip: true, ...(ft.length ? { galLamp: { cap: 'Lampiran: Foto Unit', sub: 'Penawaran Sewa Unit', subT: true, unit: true, foto: ft.map(x => ({ src: x.src, judul: x.judul || x.ket || '', ket: x.judul ? (x.ket || '') : '' })) } } : {}), info: [['Tipe sewa', SU_NAMA[t]], ...(o.masa ? [['Masa sewa', o.masa]] : []), ...(t === 'lepas' && String(o.area || '').trim() ? [['Area pemakaian', String(o.area).trim()]] : [])] };
  },
  /* S&K: teks master (Master Rate > Lini Bisnis > Sewa Unit) bila diisi (asuransi dan area dari formulir ditambahkan di belakangnya), kalau tidak bawaan prototipe yang sudah memuat keduanya */
  tnc(st) {
    const t = suTipe(st), o = st.opsi || {}, sk = satuDua(skTipeMaster('sewa_unit')[t]), area = String(o.area || '').trim();
    /* butir muatan menyebut kolom Ton dan CBM hanya bila keduanya tampil di tabel */
    const unit = (st.rows[0] || []).filter(r => num(r.tarif) > 0), umum = !['tonase', 'kub'].every(k => unit.some(r => String(r[k] || '').trim()));
    const items = sk.length ? [...sk, o.asuransi === 'include' ? SU_ASURANSI_INC : 'Asuransi unit belum termasuk dalam tarif sewa.', ...(area ? [`Batas wilayah pemakaian unit: ${area}.`] : []), ...suBooking(o)] : suSyarat(t, { ...o, umum });
    return [{ judul: `Syarat dan ketentuan sewa unit ${SU_NAMA[t].toLowerCase()}`, items }];
  },
  cek(st) {
    const t = suTipe(st), peringatan = [];
    if (t === 'lepas') (st.rows[0] || []).forEach(r => { if (num(r.tarif) > 0 && !(num(r.deposit) > 0)) peringatan.push(`Deposit ${r.tipe || 'unit'} belum diisi (minimum biasanya 2 kali harga sewa).`); else if (num(r.deposit) > 0 && num(r.deposit) < 2 * num(r.tarif)) peringatan.push(`Deposit ${r.tipe || 'unit'} kurang dari 2 kali harga sewa.`); });
    if (t === 'operasional' && !this.baris(st).some(x => x.satuan === 'per rit')) peringatan.push('Tipe driver + operasional belum punya tarif uang jalan per rute.');
    return { galat: (st.rows[0] || []).some(r => num(r.tarif) > 0) ? [] : ['Isi minimal satu tarif sewa unit.'], peringatan };
  }
};

/* ============================ MESIN 2: PILIH LAYANAN (Customs Clearance, Gudang PLB) ============================ */
/* Grup tunggal untuk layanan yang diambil dari Template per lini bisnis (urutan template dipakai apa adanya). */
const TPL_GRUP = 'tpl-template';
MESIN.pilih = {
  /* Lini yang sudah punya template di Pengaturan dokumen memakai layanan dari template itu, bukan daftar bawaan. */
  tplAktif(cfg) { const T = window.ISLTemplate; return !!(cfg.liniKey && T && T.tersimpan(cfg.liniKey) && T.baris(cfg.liniKey).length); },
  grupAktif(cfg) { return this.tplAktif(cfg) ? [TPL_GRUP] : cfg.grup; },
  labelGrupTampil(cfg, g) { return g === TPL_GRUP ? 'Layanan dari template lini bisnis' : (cfg.labelGrup ? cfg.labelGrup(g) : g); },
  awal(cfg) {
    /* layanan dari template lini bisnis langsung terpilih; harga jual diisi di form */
    const pilih = {}; if (MESIN.pilih.tplAktif(cfg)) window.ISLTemplate.baris(cfg.liniKey).forEach((_, i) => { pilih['b' + i] = {}; });
    return { pilih, mk: cfg.markupAwal ?? 20, info: clone(cfg.infoAwal || {}) };
  },
  items(cfg, st) {
    const tpl = this.tplAktif(cfg);
    const base = tpl ? window.ISLTemplate.baris(cfg.liniKey).map((x, i) => ({ grup: TPL_GRUP, n: x.layananNama, berlaku: '', satuan: window.ISLTemplate.satuan(x.satuanKode), teks: null, modal: null, key: 'b' + i })) : cfg.layanan.map((l, i) => ({ ...l, key: 'b' + i }));
    const urut = tpl ? [] : (cfg.urut || []), posisi = n => { const i = urut.indexOf(n); return i < 0 ? urut.length : i; };
    const kat = katalogLini(cfg.key).map(k => ({ grup: tpl ? TPL_GRUP : (cfg.grup.includes(k.grup) ? k.grup : (cfg.grupLain || k.grup)), n: k.n, berlaku: k.berlaku, satuan: k.satuan, teks: k.teks || null, modal: ada(k.modal) ? Number(k.modal) : null, key: k.id, custom: true }));
    const out = [];
    /* mode template: item baku (tambahan per KG) tetap ada, di akhir daftar agar tampil setelah item lain di blok Airport */
    const bakuTpl = tpl ? cfg.layanan.map((l, i) => ({ ...l, key: 'bk' + i })).filter(l => l.baku && !base.some(x => ccGrupDari(x.n) === l.grup && /tambah|additional|extra/i.test(x.n))) : [];
    this.grupAktif(cfg).forEach(g => { base.filter(x => x.grup === g && !x.baku).sort((a, b) => posisi(a.n) - posisi(b.n)).forEach(x => out.push(x)); kat.filter(x => x.grup === g).forEach(x => out.push(x)); base.filter(x => x.grup === g && x.baku).sort((a, b) => posisi(a.n) - posisi(b.n)).forEach(x => out.push(x)); });
    out.push(...bakuTpl);
    /* blok disembunyikan berlaku ke kelompok tampil, bukan grup asal, agar form dan PDF sama */
    const grupCek = l => (cfg.kelompokUi && !tpl) ? this.grupEf(cfg, st, l) : l.grup;
    const hps = new Set(Object.keys((st && st.hps) || {}).flatMap(k => k.split(',')));
    const sisa = st && (st.off || hps.size) ? out.filter(l => !(st.off && st.off[grupCek(l)]) && !hps.has(l.key)) : out;
    return cfg.saring && st ? sisa.filter(l => cfg.saring(st, l)) : sisa;
  },
  teksBatas(st, s) { return String(s).replace('{PIB}', st.info.batasPib || '15').replace('{CBM}', st.info.batasCbm || '8').replace('{KG}', st.info.batasKg || '50'); },
  nama(cfg, st, l) { return this.teksBatas(st, l.n); },
  /* nama ganti (st.nmCC: 'kunci,kunci' -> teks; satu baris formulir bisa memuat pasangan Green/Red dan 20/40 ft). nama() tetap nama asli karena dipakai mencocokkan jalur, ukuran, dan harga referensi */
  kunciNm(st, l) { return Object.keys(st.nmCC || {}).find(k => k.split(',').includes(l.key)); },
  namaGanti(st, l) { const k = this.kunciNm(st, l); return k ? String(st.nmCC[k] || '').trim() : ''; },
  namaTampil(cfg, st, l) { const n = this.nama(cfg, st, l), g = this.namaGanti(st, l); if (!g) return n; const j = /\b(green|red)\s*line/i.exec(n), u = /\b(20|40)\s*ft/i.exec(n); return [g + (u ? ` ${u[1]} ft` : ''), j ? `${j[1][0].toUpperCase()}${j[1].slice(1).toLowerCase()} line` : ''].filter(Boolean).join(' · '); },
  satuan(cfg, st, l) { return this.teksBatas(st, l.satuan || ''); },
  modal(cfg, st, l) { const c = st.pilih[l.key] || {}; if (c.modal !== undefined) return c.modal; const mr = cfg.liniKey ? modalMR(cfg.liniKey, l.n) : null; return ada(mr) ? mr : (ada(l.modal) ? l.modal : null); },
  /* Harga jual referensi (lini yang punya cfg.refJual, mis. Customs Clearance): angka bawaan dari tim, tampil transparan di kolom harga dan dipakai otomatis bila kolom dikosongkan.
     Item "tambahan" baku (tanpa kotak centang) hanya ikut bila ada layanan lain di kelompok yang sama yang dipilih. */
  refJual(cfg, st, l) {
    if (!cfg.refJual || l.teks) return null;
    const r = cfg.refJual(this.nama(cfg, st, l)); if (!ada(r)) return null;
    if (l.baku) { const g = this.grupEf(cfg, st, l); if (!this.items(cfg, st).some(x => !x.baku && st.pilih[x.key] && this.grupEf(cfg, st, x) === g) || (cfg.indukAda && !cfg.indukAda(st, l))) return null; }
    return r;
  },
  /* layanan terpilih yang harga jualnya belum diisi dan akan memakai harga referensi (untuk pop-up peringatan) */
  itemReferensi(st, cfg) {
    return this.dipilih(cfg, st).filter(l => !ada((st.pilih[l.key] || {}).jual)).map(l => ({ nama: this.nama(cfg, st, l), harga: this.refJual(cfg, st, l) })).filter(x => ada(x.harga) && x.harga > 0);
  },
  jual(cfg, st, l) { const c = st.pilih[l.key] || {}; if (ada(c.jual)) return c.jual; const ref = this.refJual(cfg, st, l); if (ada(ref)) return ref; return rekomendasiJual(this.modal(cfg, st, l), cfg.liniKey, this.nama(cfg, st, l), cfg.saranJual ? saranMR(cfg.liniKey, l.n) : null); },
  /* kelompok tabel sebuah layanan: pilihan pengguna di formulir (kelompokCC), jika tidak ada dicocokkan dari namanya */
  grupEf(cfg, st, l) {
    if (!cfg.kelompokUi) return l.grup;
    const k = (st.kelompokCC || {})[l.key]; if (k) return k;
    if (cfg.kelompokUiGrup) {
      /* pakai l.grup asli jika sudah termasuk kelompok tampil (mis. gag/gar) */
      if (l.grup && l.grup !== 'tpl-template' && cfg.kelompokUiGrup.has(l.grup)) return l.grup;
      /* untuk item template biasa, deteksi dari nama; yang tidak masuk → lain */
      const g = ccGrupDari(this.nama(cfg, st, l));
      return cfg.kelompokUiGrup.has(g) ? g : CC_GRUP.lain;
    }
    return ccGrupDari(this.nama(cfg, st, l));
  },
  html(st, cfg, e) {
    const int = lihatInt(); let h = cfg.htmlAtas ? cfg.htmlAtas(st) : '';
    const items = cfg.tampilForm ? this.items(cfg, st).filter(l => cfg.tampilForm(st, l)) : this.items(cfg, st);
    /* kelompok CC tampil seluruh daftar contoh (urutan sama dengan tabel); nomor mengikuti kelompok yang berharga, sama dengan tabel */
    const grupTampil = cfg.kelompokUi ? CC_KELOMPOK_UI : this.grupAktif(cfg);
    const bernomor = cfg.kelompokUi ? CC_KELOMPOK_UI.filter(g => items.some(l => this.grupEf(cfg, st, l) === g && (this.jual(cfg, st, l) > 0 || l.teks))) : [];
    const labelH = g => cfg.kelompokUi ? (bernomor.includes(g) ? `${bernomor.indexOf(g) + 1}. ${g}` : g) : this.labelGrupTampil(cfg, g);
    grupTampil.filter(g => !(st.off && st.off[g])).forEach(g => {
      if (cfg.kelompokUi) { h += this.htmlCC(st, cfg, g, items); return; }   /* CC: pita dan matriks Green/Red seperti PDF */
      h += `<div class="fl-bagian fl-bagian--h">${cfg.kelompokUi ? headerKelompok(st, g, bernomor, this) : `${cfg.gantiNamaGrup && g !== TPL_GRUP ? `<span class="fl-grup-nama">${inpTeks(`namaGrup.${cfg.grup.indexOf(g)}`, (st.namaGrup || {})[cfg.grup.indexOf(g)] || labelH(g), labelH(g), 'class="fl-u" aria-label="Nama grup"')}</span>` : `<span>${esc(labelH(g))}</span>`}}${tombolHapusBlok(g, this)}`}</div>`;
      if (cfg.htmlGrupAtas) h += cfg.htmlGrupAtas(st, g);
      if (cfg.kelompokUi && !items.some(l => this.grupEf(cfg, st, l) === g)) h += '<div class="fl-mut" style="margin:0 0 10px">Belum ada layanan di kelompok ini. Pindahkan layanan lewat pilihan Kelompok di tabel.</div>';
      items.filter(l => this.grupEf(cfg, st, l) === g).forEach(l => {
        const on = !!st.pilih[l.key], c = st.pilih[l.key] || {}, m = this.modal(cfg, st, l), j = this.jual(cfg, st, l), mg = margin(j, m), rendah = mg !== null && mg < targetLini(cfg.liniKey);
        const saran = cfg.saranJual ? saranMR(cfg.liniKey, l.n) : null, kotakInt = int && !cfg.saranJual;
        const ref = this.refJual(cfg, st, l), pakaiRef = ref !== null && !ada(c.jual);
        const hintRef = ref !== null ? `<div class="fl-ref ${pakaiRef ? '' : 'is-ganti'}" data-flo ${pakaiRef ? '' : 'hidden'}>Harga referensi <b>${fmtRp(ref)}</b> dipakai otomatis karena kolom dikosongkan. Ketik angka untuk menggantinya.</div>` : '';
        if (l.baku) {
          const kHtml = cfg.kelompokUi ? '<div class="fl-f"><span>Kelompok di tabel</span>' + pilihan(`kelompokCC.${l.key}`, opsiKelompok(st), this.grupEf(cfg, st, l)) + '</div>' : '';
          const iHtml = int ? `<div data-flo ${mg === null ? 'hidden' : ''} class="fl-int ${rendah ? 'is-rendah' : ''}">Margin ${fmtPct(mg)} dari ${esc((cfg.labelModal || 'modal').toLowerCase())}${rendah ? ' (di bawah target lini)' : ''}</div>` : rekomendasiHtml(m, cfg.liniKey, this.nama(cfg, st, l));
          h += '<div class="fl-item fl-item--baku"><div class="fl-item__h"><span><b>' + esc(this.nama(cfg, st, l)) + '</b><small>' + esc(this.satuan(cfg, st, l)) + (l.berlaku ? ' · berlaku untuk ' + esc(l.berlaku) : '') + '</small></span></div>' + kHtml + '<div class="fl-harga fl-harga--satu"><label class="fl-kotak"><small>' + (ref !== null ? 'Harga jual' : 'Harga jual (kosong = tidak ditampilkan)') + '</small>' + inpAngka(`pilih.${l.key}.jual`, ref !== null ? (ada(c.jual) ? c.jual : null) : j, ref !== null ? fmt(ref) : 'kosong', ref !== null ? 'data-ghost="1"' : '') + '</label></div>' + hintRef + iHtml + '</div>';
          return;
        }
        h += `<div class="fl-item ${on ? 'is-on' : ''}"><div class="fl-item__h"><label class="fl-item__cek"><input type="checkbox" data-fla="pilih" data-flx="${esc(l.key)}" ${on ? 'checked' : ''} aria-label="Pilih ${esc(this.nama(cfg, st, l))}"><span><b>${esc(this.nama(cfg, st, l))}</b><small>${esc(this.satuan(cfg, st, l))}${l.berlaku ? ' · berlaku untuk ' + esc(l.berlaku) : ''}${l.teks ? ' · ' + esc(l.teks) : ''}</small>${ada(saran) ? `<small class="fl-saran">Rekomendasi harga jual: <b>${fmtRp(bulat1000(saran))}</b></small>` : ''}</span></label>${l.custom && katalogHapusBoleh() ? `<button type="button" class="fl-x" data-fla="kat-hapus" data-flx="${esc(l.key)}" aria-label="Hapus dari katalog" title="Hapus dari katalog">×</button>` : ''}</div>
          ${cfg.kelompokUi ? `<div class="fl-f"><span>Kelompok di tabel</span>${pilihan(`kelompokCC.${l.key}`, opsiKelompok(st), this.grupEf(cfg, st, l))}</div>` : ''}
          ${on ? `<div class="fl-harga ${kotakInt ? '' : 'fl-harga--satu'}">${kotakInt ? `<label class="fl-kotak"><small>${esc(cfg.labelModal || 'Modal')}</small>${inpAngka(`pilih.${l.key}.modal`, m, '0')}</label>` : ''}<label class="fl-kotak"><small>Harga jual</small>${inpAngka(`pilih.${l.key}.jual`, ref !== null ? (ada(c.jual) ? c.jual : null) : j, ref !== null ? fmt(ref) : (l.teks ? l.teks : 'isi'), ref !== null ? 'data-ghost="1"' : '')}</label></div>${hintRef}
          ${int ? `<div data-flo ${mg === null ? 'hidden' : ''} class="fl-int ${rendah ? 'is-rendah' : ''}">Margin ${fmtPct(mg)} dari ${esc((cfg.labelModal || 'modal').toLowerCase())}${rendah ? ' (di bawah target lini)' : ''}</div>` : rekomendasiHtml(m, cfg.liniKey, this.nama(cfg, st, l))}` : ''}</div>`;
      });
      h += (cfg.formTambah ? cfg.formTambah(st, cfg, g) : this.formTambah(st, cfg, g));
    });
    h += chipPulih('cc-pulih', Object.entries(st.hps || {}));
    return h;
  },
  /* ---------- Formulir CC seperti PDF: pita bagian berikon, matriks Green/Red (FCL, LCL, Udara), PIB/PEB dan layanan lain satu harga ---------- */
  mxSel(cfg, st, l) {
    if (!l) return '<div class="fl-mx__c fl-mx__c--kosong" aria-hidden="true">—</div>';
    const int = lihatInt(), c = st.pilih[l.key] || {}, on = !!st.pilih[l.key], nama = this.nama(cfg, st, l), ref = this.refJual(cfg, st, l), j = this.jual(cfg, st, l), m = this.modal(cfg, st, l), mg = margin(j, m), rendah = mg !== null && mg < targetLini(cfg.liniKey);
    const saran = cfg.saranJual ? saranMR(cfg.liniKey, l.n) : null, aktif = on || l.baku;
    const ph = ref !== null ? fmt(ref) : (l.baku ? 'kosong' : (l.teks ? l.teks : 'isi'));
    const cek = l.baku ? '<span class="fl-mx__cek"></span>' : `<label class="fl-mx__cek"><input type="checkbox" data-fla="pilih" data-flx="${esc(l.key)}" ${on ? 'checked' : ''} aria-label="Pilih ${esc(nama)}"></label>`;
    const isi = aktif ? inpAngka(`pilih.${l.key}.jual`, ref !== null ? (ada(c.jual) ? c.jual : null) : j, ph, `${ref !== null ? 'data-ghost="1" ' : ''}aria-label="Harga jual ${esc(nama)}"`) : `<input class="fl-n" disabled placeholder="${esc(ph)}" aria-label="Harga jual ${esc(nama)}">`;
    const info = !aktif ? '' : int ? `<div data-flo ${mg === null ? 'hidden' : ''} class="fl-int ${rendah ? 'is-rendah' : ''}" title="${esc(`Margin ${fmtPct(mg)} dari ${(cfg.labelModal || 'modal').toLowerCase()}`)}">Margin ${fmtPct(mg)}${rendah ? ' ▼' : ''}</div>` : rekomendasiHtml(m, cfg.liniKey, nama);
    return `<div class="fl-mx__c ${aktif ? 'is-on' : ''}"><div class="fl-mx__in">${cek}${isi}</div>${ada(saran) && aktif ? `<small class="fl-saran">Rekomendasi harga jual: <b>${fmtRp(bulat1000(saran))}</b></small>` : ''}${info}</div>`;
  },
  mxNama(cfg, st, l, lab, ks = [l.key], ksNm = ks) {
    const x = lab(l), kn = this.kunciNm(st, l) || ksNm.join(','), g = this.namaGanti(st, l), u = ksNm !== ks ? (/ (20|40) ft$/.exec(x.n) || [''])[0] : '', asli = u ? x.n.slice(0, -u.length) : x.n, ed = bisaEdit(); if (g) x.n = g + u;
    if (ed && UI.ubahBaris === kn) return `<div class="fl-mx__n"><div>${inpTeks(`nmCC.${kn}`, g || asli, asli, 'class="fl-u" aria-label="Nama layanan" data-flblok="1"')}</div><button type="button" class="fl-ikon" data-fla="nm-selesai" aria-label="Selesai mengubah layanan" title="Selesai (Enter)">${IKON_CEK}</button></div>`;
    const alat = ed ? `<span class="fl-ck__aksi">${tombolUbahNama(kn)}${l.custom ? '' : `<button type="button" class="fl-x" data-fla="cc-hapus" data-flx="${esc(ks.join(',') + '|' + x.n)}" aria-label="Hapus layanan" title="Hapus layanan">×</button>`}</span>` : '', hapus = alat + (l.custom && katalogHapusBoleh() ? `<button type="button" class="fl-x" data-fla="kat-hapus" data-flx="${esc(l.key)}" aria-label="Hapus dari katalog" title="Hapus dari katalog">×</button>` : '');
    return `<div class="fl-mx__n"><div><b>${esc(x.n)}</b>${(x.s || []).map(t => `<small>${esc(t)}</small>`).join('')}</div>${hapus}</div>`;
  },
  /* jenis: fcl | lcl | udara. Pasangan Green/Red dicocokkan dari jenis baris (utama/tambahan, 20/40 ft), bukan urutan, agar item kustom tidak menggeser baris. */
  mxPita(cfg, st, jenis, ik, judul, sub, gHijau, gMerah, items) {
    const reAdd = /tambahan|additional/i, angka = x => { const m = /(\d+(?:[.,]\d+)?)/.exec(x); return m ? m[1] : ''; };
    const ukr = n => /\b20/.test(n) ? '20' : /\b40/.test(n) ? '40' : '';
    const kunci = l => { if (l.custom) return 'c:' + l.key; const n = this.nama(cfg, st, l), t = reAdd.test(n) ? 't' : 'p'; return jenis === 'fcl' ? t + ukr(n) : t; };
    const lab = l => { const n = this.nama(cfg, st, l), add = reAdd.test(n), u = ukr(n), sat = this.satuan(cfg, st, l); if (l.custom) return { n, s: [sat] };
      if (jenis === 'fcl') return { n: (add ? 'Tambahan kontainer' : 'Customs clearance') + (u ? ' ' + u + ' ft' : ''), s: [sat] };
      if (jenis === 'lcl') return add ? { n: 'Tambahan LCL', s: ['per ton / CBM kelebihan'] } : { n: 'LCL handling', s: [/di bawah/i.test(n) ? `minimum ${angka(n)} ton / CBM (mana lebih tinggi)` : sat] };
      return add ? { n: 'Tambahan handling', s: [sat] } : { n: 'Airport handling', s: [/pertama/i.test(n) ? `${angka(n)} KG pertama` : '', sat].filter(Boolean) }; };
    const lst = g => items.filter(l => this.grupEf(cfg, st, l) === g && (jenis === 'lcl' ? /\blcl\b/i.test(this.nama(cfg, st, l)) : jenis === 'fcl' ? !/\blcl\b/i.test(this.nama(cfg, st, l)) : true));
    const A = lst(gHijau), B = lst(gMerah), peta = new Map();
    [[A, 0], [B, 1]].forEach(([ls, i]) => ls.forEach(l => { const k = kunci(l); if (!peta.has(k)) peta.set(k, [[], []]); peta.get(k)[i].push(l); }));
    const urut = ['p20', 'p40', 'p', 't20', 't40', 't'], ks = [...peta.keys()].sort((a, b) => { const ia = urut.indexOf(a), ib = urut.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    let baris = ''; ks.forEach(k => { const [a, b] = peta.get(k); for (let i = 0; i < Math.max(a.length, b.length); i++) { const l = a[i] || b[i];
      baris += `<div class="fl-mx__r"><div class="fl-mx__nm">${this.mxNama(cfg, st, l, lab, [a[i], b[i]].filter(Boolean).map(z => z.key), jenis === 'fcl' && !l.custom ? ks.filter(z => z[0] === k[0] && z[1] !== ':').flatMap(z => peta.get(z)).map(z => z[i]).filter(Boolean).map(z => z.key) : undefined)}</div><div class="fl-mx__j fl-mx__j--g"><span class="fl-mx__lb">${(st.info || {}).arah === 'ekspor' ? 'Tarif' : 'Green line'}</span>${this.mxSel(cfg, st, a[i])}</div><div class="fl-mx__j fl-mx__j--r"><span class="fl-mx__lb">Red line</span>${this.mxSel(cfg, st, b[i])}</div></div>`; } });
    if (!baris) return '';
    const off = g => !!(st.off && st.off[g]);
    const eks = (st.info || {}).arah === 'ekspor';
    return `<section class="fl-mx fl-mx--${jenis}${eks ? ' fl-mx--satu' : ''}"><div class="fl-pita fl-pita--${jenis}"><i aria-hidden="true">${IKON_PITA[ik]}</i><b>${esc(judul)}</b><small class="fl-pita__s">${esc(sub)}</small></div>
      <div class="fl-mx__hd"><span></span><span class="g">${eks ? 'Tarif' : 'Green line'}${off(gHijau) ? '' : tombolHapusBlok(gHijau, this)}</span><span class="r">Red line${off(gMerah) ? '' : tombolHapusBlok(gMerah, this)}</span></div>${baris}</section>`;
  },
  htmlCC(st, cfg, g, items) {
    const G = CC_GRUP, tampil = k => !(st.off && st.off[G[k]]);
    const tambah = (...gs) => { const t = gs.filter(x => tampil(x)).map(x => cfg.formTambah(st, cfg, G[x])).join(''); return t ? `<div class="fl-mx__tb">${t}</div>` : ''; };
    if (g === G.gr && tampil('gl')) return '';   /* dirender bersama kolom Green */
    if (g === G.gar && tampil('gag')) return '';
    if (g === G.gl || g === G.gr) return this.mxPita(cfg, st, 'fcl', 'laut', 'Tarif laut FCL', 'per kontainer', G.gl, G.gr, items) + this.mxPita(cfg, st, 'lcl', 'lcl', 'Tarif laut LCL', 'per ton atau CBM, mana yang lebih tinggi', G.gl, G.gr, items) + tambah('gl', 'gr');
    if (g === G.gag || g === G.gar) return this.mxPita(cfg, st, 'udara', 'udara', 'Tarif udara', 'handling utama + tambahan per kg', G.gag, G.gar, items) + tambah('gag', 'gar');
    const pib = g === G.pib, ik = pib ? 'pib' : 'dok', def = pib ? 'Kepabeanan PIB / PEB' : 'Dokumen & layanan lain', sub = pib ? 'satu tarif, tidak per jalur' : 'satu harga, tidak per jalur';
    const baris = items.filter(l => this.grupEf(cfg, st, l) === g).map(l => {
      const x = { n: this.nama(cfg, st, l), s: [this.satuan(cfg, st, l), l.teks || ''].filter(Boolean) };
      const pindah = !l.baku ? `<label class="fl-mx__pd"><span>Kelompok di tabel</span>${pilihan(`kelompokCC.${l.key}`, opsiKelompok(st), g)}</label>` : '';
      return `<div class="fl-mx__r fl-mx__r--1"><div class="fl-mx__nm">${this.mxNama(cfg, st, l, () => x)}${pindah}</div><div class="fl-mx__j">${this.mxSel(cfg, st, l)}</div></div>`; }).join('');
    return `<section class="fl-mx fl-mx--${pib ? 'pib' : 'dok'}"><div class="fl-pita fl-pita--${pib ? 'pib' : 'dok'}"><i aria-hidden="true">${IKON_PITA[ik]}</i>${headerKelompok(st, g, [], this, def, sub)}</div>${baris || '<div class="fl-mut" style="margin:0 0 10px">Belum ada layanan di kelompok ini. Pindahkan layanan lewat pilihan Kelompok di tabel.</div>'}</section>${cfg.formTambah(st, cfg, g)}`;
  },
  formTambah() { return ''; },
  katItem(cfg, grup, v) { if (!v.n) throw new Error('Nama layanan wajib diisi.'); return { grup, n: v.n, berlaku: v.berlaku || (cfg.adaBerlaku ? 'Impor & ekspor' : ''), satuan: v.satuan || 'per dokumen', teks: v.teks || null, modal: num(v.modal), label: v.n }; },
  aksi(a, x, st) {
    if (a === 'cc-hapus') { const i = String(x).indexOf('|'); (st.hps = st.hps || {})[x.slice(0, i)] = x.slice(i + 1); return true; }
    if (a === 'cc-pulih') { if (st.hps) delete st.hps[x]; return true; }
    if (a === 'pilih') { if (st.pilih[x]) delete st.pilih[x]; else st.pilih[x] = {}; return true; } return false; },
  ubah(path, st, cfg) { const j = /^pilih\.([^.]+)\.jual$/.exec(path); if (j && cfg && cfg.kosongNol && !ada((st.pilih[j[1]] || {}).jual) && cfg.kosongNol(st, j[1])) st.pilih[j[1]].jual = 0;   /* kosong = tidak ditawarkan */
    const m = /^pilih\.([^.]+)\.(modal|mk)$/.exec(path); if (m && st.pilih[m[1]]) delete st.pilih[m[1]].jual; if (path === 'mk') Object.values(st.pilih).forEach(c => { delete c.mk; delete c.jual; }); },
  hapusKatalog(st, cfg, id) { delete st.pilih[id]; },
  dipilih(cfg, st) { return this.items(cfg, st).filter(l => l.baku ? (Number(this.jual(cfg, st, l)) > 0 && (!cfg.indukAda || cfg.indukAda(st, l))) : !!st.pilih[l.key]); },
  labelBlok(cfg, g) { return this.grupAktif(cfg).includes(g) ? this.labelGrupTampil(cfg, g) : null; },
  baris(st, cfg) { return this.dipilih(cfg, st).map(l => ({ l, j: this.jual(cfg, st, l) })).filter(x => ada(x.j) && x.j > 0).map(({ l, j }) => ({ item: this.namaTampil(cfg, st, l), satuan: this.satuan(cfg, st, l), jual: j, modal: this.modal(cfg, st, l), desk: l.berlaku || '', bagian: l.grup === TPL_GRUP ? '' : tanpaHuruf(l.grup) })); },
  cek(st, cfg) { return { galat: this.baris(st, cfg).length ? [] : ['Pilih layanan dan isi harga jual minimal satu.'], peringatan: [] }; }
};
const P = MESIN.pilih;
const IKON_PITA = Object.fromEntries(Object.entries({ laut: '<path d="M3 17l1.5 3h15L21 17"/><path d="M5 17v-6l7-3 7 3v6"/><path d="M12 4v4"/>', lcl: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>', udara: '<path d="M2 14l8-2-3-8h2l6 8 5-1a2 2 0 0 1 0 4l-5-1-6 8H7l3-8-8-2z"/>', pib: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 13l2 2 4-4"/>', dok: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h6M9 16h6"/>' }).map(([k, d]) => [k, `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`]));

/* grup mengikuti contoh quotation Customs Clearance (nomor 1-14), sisanya di "Lainnya" paling bawah */
const CC_GRUP = { gl: 'Green Line Container Handling', gr: 'Red Line Container Handling', gag: 'Airport Handling – Green Line', gar: 'Airport Handling – Red Line', fum: 'Fumigasi', fumx: 'Handling Fumigasi', pib: 'PIB / PEB', kar: 'Karantina hewan/tumbuhan', cooe: 'COO Elektronik', cook: 'COO Konvensional', pick: 'Pick Up / Delivery Document', ext: 'Extend Eksport', book: 'Submit SI', fee: 'Fee Administrasi', lain: 'Lainnya' };
const CC_CONTOH = ['gl', 'gr', 'gag', 'gar', 'fum', 'fumx', 'pib', 'kar', 'cooe', 'cook', 'pick', 'ext', 'book', 'fee'].map(k => CC_GRUP[k]);
/* kelompok tampil di formulir CC: hanya 6 blok utama; sisanya masuk "Lainnya" */
const CC_KELOMPOK_UI = [CC_GRUP.gl, CC_GRUP.gr, CC_GRUP.gag, CC_GRUP.gar, CC_GRUP.pib, CC_GRUP.lain];
const CC_KELOMPOK_UI_SET = new Set(CC_KELOMPOK_UI);
/* Nama blok yang bisa diubah pengguna lewat ikon pensil di formulir CC. Disimpan di st.namaBlokCC[kunci pendek] dan menggantikan judul blok yang sepadan di pratinjau dan PDF. */
const IKON_PENSIL = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
const IKON_CEK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';
const namaBlokCC = (st, g) => { const k = CC_GRUP_KEY[g]; return k ? String(((st && st.namaBlokCC) || {})[k] || '').trim() : ''; };
const opsiKelompok = st => CC_KELOMPOK_UI.map(g => [g, namaBlokCC(st, g) || g]);
function headerKelompok(st, g, bernomor, M, def, sub) {
  const kk = CC_GRUP_KEY[g], nama = namaBlokCC(st, g), no = bernomor.includes(g) ? `${bernomor.indexOf(g) + 1}. ` : '', ubah = UI.ubahBlok === g, ed = bisaEdit();
  const judul = ubah
    ? `<span class="fl-grup-nama">${no ? `<span class="fl-grup-no">${esc(no)}</span>` : ''}${inpTeks(`namaBlokCC.${kk}`, nama || def || g, def || g, 'class="fl-u" aria-label="Nama blok" data-flblok="1"')}</span>`
    : `<span>${esc(no + (nama || def || g))}${nama ? ' <small class="fl-mut">· nama diubah</small>' : ''}</span>${sub && !nama ? `<small class="fl-pita__s">${esc(sub)}</small>` : ''}`;
  const aksi = !ed ? '' : ubah
    ? `${nama ? `<button type="button" class="fl-x fl-x--teks" data-fla="blok-reset" data-flx="${esc(g)}" title="Kembalikan ke nama asli">Nama asli</button>` : ''}<button type="button" class="fl-ikon" data-fla="blok-selesai" data-flx="${esc(g)}" aria-label="Selesai mengubah nama blok" title="Selesai (Enter)">${IKON_CEK}</button>`
    : `<button type="button" class="fl-ikon" data-fla="blok-ubah" data-flx="${esc(g)}" aria-label="Ubah nama blok ${esc(nama || g)}" title="Ubah nama blok: tampil di pratinjau dan PDF">${IKON_PENSIL}</button>`;
  return `${judul}<span class="fl-bagian__aksi">${aksi}${tombolHapusBlok(g, M)}</span>`;
}
/* nama grup → kunci pendek (kebalikan CC_GRUP) */
const CC_GRUP_KEY = Object.fromEntries(Object.entries(CC_GRUP).map(([k, v]) => [v, k]));
/* Kelompok PDF 021 untuk layanan dari template (dicocokkan dari namanya). Yang tidak cocok masuk "Lainnya". */
const CC_POLA = [
  [/extra moving fumigasi|handling fumigasi/i, 'fumx'], [/fumigasi/i, 'fum'],
  [/airport.*green|green.*airport/i, 'gag'], [/airport.*red|red.*airport/i, 'gar'],
  [/\bgreen\b.*kgs?\b|kgs?\b.*\bgreen\b/i, 'gag'], [/\bred\b.*kgs?\b|kgs?\b.*\bred\b/i, 'gar'],
  [/green line/i, 'gl'], [/red line/i, 'gr'],
  [/pib|peb/i, 'pib'], [/karantina/i, 'kar'],
  [/coo.*elektronik/i, 'cooe'], [/coo.*konvensional/i, 'cook'],
  [/pick ?up|delivery/i, 'pick'], [/extend/i, 'ext'], [/booking|submit si/i, 'book'], [/fee admin/i, 'fee'],
];
/* layanan template Gudang PLB dikelompokkan ke grup A, C, D, atau F menurut namanya */
const plbGrupDari = nama => /storage/i.test(nama) ? 'D. Storage' : /overtime|sewa/i.test(nama) ? 'F. Lainnya' : /handling|lolo|e-?seal|stuffing|stripping/i.test(nama) ? 'C. Handling' : /bc|pib|peb|customs|dokumen/i.test(nama) ? 'A. Customs clearance (pelabuhan)' : 'F. Lainnya';
/* HARGA JUAL REFERENSI Customs Clearance (disebutkan tim, 3 Nov 2026). Master Rate tidak punya modal untuk CC, jadi harga jual diisi dari tabel ini.
   Dicocokkan dari NAMA layanan (bukan urutan), sehingga berlaku untuk layanan bawaan form maupun layanan dari template Master Rate. g = Green Line, r = Red Line.
   fcl20/fcl40 = kontainer pertama; ...t = tambahan; lcl = LCL pertama (di bawah batas CBM); lclt = tambahan per CBM; air = Airport 50 KG pertama; airt = tambahan per KG. */
const CC_REF = {
  g: { fcl20: 300000, fcl20t: 100000, fcl40: 350000, fcl40t: 150000, lcl: 800000, lclt: 250000, air: 800000, airt: 8000 },
  r: { fcl20: 800000, fcl20t: 600000, fcl40: 1000000, fcl40t: 800000, lcl: 1500000, lclt: 500000, air: 1500000, airt: 10000 }
};
function refJualCC(nama) {
  const n = String(nama || '').toLowerCase(), tambah = /tambah|additional|extra/.test(n);
  const jalur = /\bgreen\b/.test(n) ? 'g' : /\bred\b/.test(n) ? 'r' : '';
  if (jalur) {
    const T = CC_REF[jalur];
    if (/kgs?\b|airport/.test(n)) return tambah ? T.airt : T.air;
    if (/\blcl\b|\bcbm\b|\bm3\b/.test(n)) return tambah ? T.lclt : T.lcl;
    const uk = /(^|\D)20\s*(ft|'|feet)?(\D|$)/.test(n) ? '20' : /(^|\D)40\s*(ft|'|feet)?(\D|$)/.test(n) ? '40' : '';
    return uk ? T['fcl' + uk + (tambah ? 't' : '')] : null;  /* tambahan tanpa ukuran: tidak ada referensi */
  }
  if (/pib|peb/.test(n)) return tambah ? 5000 : 250000;
  if (/coo/.test(n)) return /elektronik/.test(n) ? 250000 : /konv/.test(n) ? 350000 : null;
  if (/karantina/.test(n)) return 800000;
  if (/pick ?up|delivery/.test(n)) return 150000;
  if (/fee admin/.test(n)) return 100000;
  if (/extend/.test(n)) return 350000;
  if (/booking|submit si/.test(n)) return 150000;
  return null;
}
/* jenis baris CC dari nama: jalur (g/r), ukuran (fcl20/40, lcl, air, pib), tambahan atau utama */
const jenisCC = nama => {
  const n = String(nama || '').toLowerCase(), tambah = /tambah|additional|extra/.test(n), jalur = /\bgreen\b/.test(n) ? 'g' : /\bred\b/.test(n) ? 'r' : '';
  const kind = /pib|peb/.test(n) ? 'pib' : /kgs?\b|airport/.test(n) ? 'air' : /\blcl\b|\bcbm\b|\bm3\b/.test(n) ? 'lcl' : !jalur ? '' : /(^|\D)20\s*(ft|'|feet)?(\D|$)/.test(n) ? 'fcl20' : /(^|\D)40\s*(ft|'|feet)?(\D|$)/.test(n) ? 'fcl40' : /kontainer|container/.test(n) ? 'fcl' : '';
  return { tambah, jalur, kind };
};
const CC_JUDUL = 'Penawaran Tarif Customs Clearance';
const ccGrupDari = nama => { const n = String(nama || ''), hit = CC_POLA.find(([re]) => re.test(n)); return hit ? CC_GRUP[hit[1]] : CC_GRUP.lain; };

LINI.customs_clearance = {
  key: 'customs_clearance', mesin: 'pilih', liniKey: 'customs_clearance', kelompokUi: true, kelompokUiGrup: CC_KELOMPOK_UI_SET, nama: 'Customs Clearance', judul: 'Penawaran Tarif Customs Clearance',
  ket: 'Dokumen, laut, udara, at cost. Biaya operasional internal sebagai dasar margin. Kontrak, Rupiah.',
  labelModal: 'Biaya operasional (internal)', adaBerlaku: true, adaTeks: true,
  infoAwal: { arah: 'impor', port: 'Tanjung Priok, Jakarta', bandara: 'Soekarno-Hatta (CGK)', batasPib: 15, batasCbm: 8, batasKg: 50 },
  refJual: refJualCC,
  grup: [...CC_CONTOH, CC_GRUP.lain],
  grupLain: CC_GRUP.lain,
  saranJual: true,
  labelGrup: g => CC_KELOMPOK_UI_SET.has(g) ? g : CC_GRUP.lain,
  urut: ['Green line 20ft', 'Green line, kontainer tambahan', 'Green line 40ft', 'Green line LCL, di bawah {CBM} CBM', 'Green line LCL, tambahan per CBM', 'Red line 20ft', 'Red line, kontainer tambahan', 'Red line 40ft', 'Green line 20ft, kontainer tambahan', 'Green line 40ft, kontainer tambahan', 'Red line 20ft, kontainer tambahan', 'Red line 40ft, kontainer tambahan', 'Red line LCL, di bawah {CBM} CBM', 'Red line LCL, tambahan per CBM', 'Green line, {KG} KG pertama', 'Airport Handling – Green Line, tambahan per KG', 'Red line, {KG} KG pertama', 'Airport Handling – Red Line, tambahan per KG', 'Fumigasi', 'Extra Moving Fumigasi', 'PIB/PEB, di bawah {PIB} item', 'PIB/PEB, tambahan per item', 'Karantina hewan/tumbuhan', 'COO elektronik', 'COO konversional', 'Pick Up / Delivery Document', 'Extend Eksport', 'Booking Kapal', 'Fee Administrasi'],
  layanan: [
    [CC_GRUP.pib, 'PIB/PEB, di bawah {PIB} item', 'Impor & ekspor', 'per dokumen'], [CC_GRUP.pib, 'PIB/PEB, tambahan per item', 'Impor & ekspor', 'per item', null, true], [CC_GRUP.lain, 'Adm doc charge', 'Impor & ekspor', 'per dokumen'], [CC_GRUP.lain, 'Document handling', 'Impor & ekspor', 'per set'], [CC_GRUP.cooe, 'COO elektronik', 'Impor & ekspor', 'per dokumen'], [CC_GRUP.cook, 'COO konversional', 'Impor & ekspor', 'per dokumen'],
    [CC_GRUP.gl, 'Green line 20ft', 'Impor & ekspor', 'per kontainer'], [CC_GRUP.gl, 'Green line 40ft', 'Impor & ekspor', 'per kontainer'], [CC_GRUP.gl, 'Green line, kontainer tambahan', 'Impor & ekspor', 'per kontainer'], [CC_GRUP.gl, 'Green line LCL, di bawah {CBM} CBM', 'Impor & ekspor', 'per shipment'], [CC_GRUP.gl, 'Green line LCL, tambahan per CBM', 'Impor & ekspor', 'per CBM', null, true],
    [CC_GRUP.gr, 'Red line 20ft', 'Impor', 'per kontainer'], [CC_GRUP.gr, 'Red line 40ft', 'Impor', 'per kontainer'], [CC_GRUP.gr, 'Red line, kontainer tambahan', 'Impor', 'per kontainer'], [CC_GRUP.gr, 'Red line LCL, di bawah {CBM} CBM', 'Impor', 'per shipment'], [CC_GRUP.gr, 'Red line LCL, tambahan per CBM', 'Impor', 'per CBM', null, true],
    [CC_GRUP.lain, 'BPOM (jasa)', 'Impor', 'per kontainer'], [CC_GRUP.lain, 'SSM quarantine', 'Impor & ekspor', 'per kontainer'], [CC_GRUP.lain, 'Sticker DG', 'Ekspor', 'per barang'], [CC_GRUP.lain, 'Syahbandar', 'Ekspor', 'per kontainer'],
    [CC_GRUP.gag, 'Green line, {KG} KG pertama', 'Impor & ekspor', 'per {KG} KG'], [CC_GRUP.gag, 'Airport Handling – Green Line, tambahan per KG', 'Impor & ekspor', 'per KG', null, true], [CC_GRUP.gar, 'Red line, {KG} KG pertama', 'Impor', 'per {KG} KG'], [CC_GRUP.gar, 'Airport Handling – Red Line, tambahan per KG', 'Impor', 'per KG', null, true],
    [CC_GRUP.lain, 'Lift on, lift off, storage', 'Impor & ekspor', 'per kontainer', 'At cost'], [CC_GRUP.lain, 'Marine insurance premium', 'Impor & ekspor', 'invoice value', 'Jika diperlukan, at cost'], [CC_GRUP.lain, 'Lainnya', 'Impor & ekspor', 'kasus per kasus', 'At cost'],
    [CC_GRUP.fum, 'Fumigasi', 'Impor & ekspor', 'per container'], [CC_GRUP.fumx, 'Extra Moving Fumigasi', 'Impor & ekspor', 'per container'], [CC_GRUP.kar, 'Karantina hewan/tumbuhan', 'Impor & ekspor', 'per container'], [CC_GRUP.pick, 'Pick Up / Delivery Document', 'Impor & ekspor', 'per delivery'], [CC_GRUP.ext, 'Extend Eksport', 'Ekspor', 'per shipment'], [CC_GRUP.book, 'Booking Kapal', 'Impor & ekspor', 'per shipment'], [CC_GRUP.fee, 'Fee Administrasi', 'Impor & ekspor', 'per invoice'],
    [CC_GRUP.gl, 'Green line 20ft, kontainer tambahan', 'Impor & ekspor', 'per kontainer', null, true], [CC_GRUP.gl, 'Green line 40ft, kontainer tambahan', 'Impor & ekspor', 'per kontainer', null, true], [CC_GRUP.gr, 'Red line 20ft, kontainer tambahan', 'Impor', 'per kontainer', null, true], [CC_GRUP.gr, 'Red line 40ft, kontainer tambahan', 'Impor', 'per kontainer', null, true]
  ].map(([grup, n, berlaku, satuan, teks, baku]) => ({ grup, n, berlaku, satuan, teks: teks || null, modal: null, baku: baku || false })),
  judulArah: (st, j) => [CC_JUDUL, CC_JUDUL + ' Impor', CC_JUDUL + ' Ekspor', ''].includes(String(j || '').trim()) ? CC_JUDUL + ((st.info || {}).arah === 'ekspor' ? ' Ekspor' : ' Impor') : j,
  /* Ekspor tanpa jalur merah dan layanan khusus impor; Impor tanpa layanan khusus ekspor */
  saring(st, l) { return (st.info || {}).arah === 'ekspor' ? !(/^impor$/i.test(l.berlaku) || /\bred\b/i.test(l.n)) : !/^ekspor$/i.test(l.berlaku); },
  /* tambahan per ukuran ikut hanya bila baris utamanya dipilih, dan digantikan tambahan lama (tanpa ukuran) yang masih dipilih di draf */
  indukAda(st, l) {
    const a = jenisCC(P.nama(this, st, l)); if (!a.tambah || !a.kind) return true;
    const pil = P.items(this, st).filter(x => !x.baku && st.pilih[x.key]).map(x => jenisCC(P.nama(this, st, x)));
    if (/^fcl\d/.test(a.kind) && pil.some(x => x.tambah && x.jalur === a.jalur && x.kind === 'fcl')) return false;
    return pil.some(x => !x.tambah && x.kind === a.kind && x.jalur === a.jalur);
  },
  tampilForm(st, l) { const a = jenisCC(P.nama(this, st, l)); return !(a.tambah && a.kind && (l.baku || (a.kind === 'fcl' && !st.pilih[l.key]))); },
  kosongNol(st, key) { const l = P.items(this, st).find(x => x.key === key); return !!(l && l.baku && jenisCC(P.nama(this, st, l)).tambah); },
  htmlAtas(st) {
    const eks = st.info.arah === 'ekspor', dis = bisaEdit() ? '' : ' disabled', off = k => !!(st.off && st.off[CC_GRUP[k]]);
    const chip = (a, x, on, t) => `<button type="button" class="fl-chipbtn" aria-pressed="${on}" data-fla="${a}" data-flx="${x}"${dis}>${t}</button>`;
    const items = P.items(this, st).map(l => ({ l, ...jenisCC(P.nama(this, st, l)) })).filter(x => x.tambah && x.l.baku);
    const sel = (kind, jalur) => items.filter(x => x.kind === kind && x.jalur === jalur).map(({ l }) => {
      const c = st.pilih[l.key] || {}, ref = refJualCC(P.nama(this, st, l)), nol = c.jual === 0;
      return `<label class="fl-kotak"><small>${eks || !jalur ? 'Tarif' : jalur === 'g' ? 'Green line' : 'Red line'}</small>${inpAngka(`pilih.${l.key}.jual`, c.jual > 0 ? c.jual : null, nol ? '-' : ref ? fmt(ref) : 'isi', ref && !nol ? 'data-ghost="1"' : '')}</label>`; }).join('');
    const baris = [['fcl20', 'Kontainer ke-2 dst. 20 ft'], ['fcl40', 'Kontainer ke-2 dst. 40 ft'], ['lcl', 'LCL, per ton / CBM'], ['air', 'Airport, per kg'], ['pib', `PIB, per item di atas ${st.info.batasPib || 15}`]]
      .map(([k, t]) => { const isi = k === 'pib' ? sel(k, '') : sel(k, 'g') + sel(k, 'r'); return isi ? `<div class="cc-tamb__r"><b>${esc(eks && k === 'pib' ? t.replace('PIB', 'PEB') : t)}</b>${isi}</div>` : ''; }).join('');
    return `<div class="fl-kartu cc-atur"><div class="fl-sub-h">Template</div><div class="fl-dsb__opt">${chip('cc-arah', 'impor', !eks, 'Impor')}${chip('cc-arah', 'ekspor', eks, 'Ekspor')}</div></div>
    <div class="fl-grid2"><label class="fl-f"><span>Pelabuhan</span>${inpTeks('info.port', st.info.port, 'Tanjung Priok, Jakarta', 'list="fl-dl-port"')}${datalist('fl-dl-port', ['Tanjung Priok, Jakarta', 'Patimban, Subang', 'Tanjung Perak, Surabaya'])}</label><label class="fl-f"><span>Bandara</span>${inpTeks('info.bandara', st.info.bandara ?? 'Soekarno-Hatta (CGK)', 'Soekarno-Hatta (CGK)', 'list="fl-dl-bdr"')}${datalist('fl-dl-bdr', ['Soekarno-Hatta (CGK)', 'Juanda (SUB)', 'Kertajati (KJT)'])}</label><label class="fl-f"><span>Batas LCL (CBM)</span>${inpAngka('info.batasCbm', st.info.batasCbm, '8')}</label><label class="fl-f"><span>Batas Airport (KG)</span>${inpAngka('info.batasKg', st.info.batasKg, '50')}</label><label class="fl-f"><span>Batas PIB (jumlah item)</span>${inpAngka('info.batasPib', st.info.batasPib, '15')}</label></div>
    <div class="fl-kartu cc-atur"><div class="fl-sub-h">Bagian di tabel dan PDF</div><div class="fl-dsb__opt">${chip('cc-bagian', 'laut', !(off('gl') && off('gr')), 'Pelabuhan')}${chip('cc-bagian', 'udara', !(off('gag') && off('gar')), 'Bandara')}</div></div>
    ${baris ? `<div class="fl-kartu cc-atur cc-tamb"><div class="fl-sub-h">Tarif tambahan</div>${baris}<div class="fl-mut">Kosongkan bila tidak ditawarkan.</div></div>` : ''}`;
  },
  baris(st) { return P.baris(st, this); },
  dok(st) {
    /* Desain disepakati (docs/kesepakatan/quotation-customs-clearance.md): tabel layanan per jalur + tabel dokumen; tambahan jadi baris kecil di bawah harga */
    const eks = st.info.arah === 'ekspor', items = P.dipilih(this, st);
    const nm = l => P.nama(this, st, l), ub = l => P.namaGanti(st, l), sat = l => P.satuan(this, st, l), J = l => jenisCC(nm(l));
    const hr = l => { const j = P.jual(this, st, l); return j > 0 ? angkaDok(j) : (l.teks || ''); };
    const grp = l => (st.kelompokCC || {})[l.key] || (l.grup && l.grup !== 'tpl-template' && l.grup !== CC_GRUP.lain ? l.grup : ccGrupDari(nm(l)));
    const its = k => items.filter(l => grp(l) === CC_GRUP[k] && hr(l));
    const tm = k => ((st.off && st.off[CC_GRUP[k]]) ? [] : ((st.tambahanCC || {})[k] || [])).map(x => ({ n: x.nama, s: x.satuan, v: x.harga > 0 ? angkaDok(x.harga) : '' }));
    const angka = x => { const m = /(\d+(?:[.,]\d+)?)/.exec(x); return m ? m[1] : ''; };
    const rp = v => /^[\d.,]+$/.test(v) ? 'Rp ' + v : v;
    const lanes = eks ? ['gl'] : ['gl', 'gr'], udara = eks ? ['gag'] : ['gag', 'gar'], dipakai = new Set();
    /* satu jenis layanan = satu baris; tarif tambahannya menempel di kolom jalurnya */
    const baris1 = (gks, kind, nama, ket, plus, ukr = '') => {
      const u = gks.map(k => its(k).filter(l => !J(l).tambah && J(l).kind === kind));
      const t = gks.map(k => its(k).find(l => J(l).tambah && J(l).kind === kind) || (ukr ? its(k).find(l => J(l).tambah && J(l).kind === 'fcl') : null));
      return Array.from({ length: Math.max(0, ...u.map(x => x.length)) }, (_, i) => {
        const l = u.map(x => x[i]).find(Boolean); u.forEach(x => x[i] && dipakai.add(x[i]));
        return { n: ub(l) ? ub(l) + ukr : nama, s: ket(l), c: gks.map((k, j) => { const a = u[j][i], tb = !i && a && t[j]; if (tb) dipakai.add(tb); return { v: a ? hr(a) : '', sat: tb ? plus(rp(hr(tb))) : undefined }; }) };
      });
    };
    const sisa = gks => gks.flatMap((k, j) => its(k).filter(l => !dipakai.has(l)).map(l => ({ n: ub(l) || nm(l), s: sat(l), c: gks.map((_, z) => ({ v: z === j ? hr(l) : '' })) })));
    const manual = gks => gks.flatMap((k, j) => tm(k).map(x => ({ n: x.n, s: x.s, c: gks.map((_, z) => ({ v: z === j ? x.v : '' })) })));
    const laut = [...baris1(lanes, 'fcl20', 'Customs clearance 20 ft', () => 'per kontainer', v => `ke-2 dst. ${v}`, ' 20 ft'), ...baris1(lanes, 'fcl40', 'Customs clearance 40 ft', () => 'per kontainer', v => `ke-2 dst. ${v}`, ' 40 ft'),
      ...baris1(lanes, 'lcl', 'LCL handling', l => `minimum ${/di bawah/i.test(nm(l)) ? angka(nm(l)) : st.info.batasCbm || 8} ton / CBM (mana lebih tinggi)`, v => `+ ${v} / ton·CBM`)];
    laut.push(...sisa(lanes), ...manual(lanes));
    const air = baris1(udara, 'air', 'Airport handling', l => `${/pertama/i.test(nm(l)) ? angka(nm(l)) : st.info.batasKg || 50} kg pertama`, v => `+ ${v} / kg`);
    air.push(...sisa(udara), ...manual(udara));
    const pib = its('pib'), tb = pib.find(l => J(l).tambah), N = st.info.batasPib || 15, utama = pib.filter(l => !J(l).tambah);
    const dok = utama.map((l, i) => ({ n: ub(l) || (eks ? 'PEB' : 'PIB'), s: `di bawah ${N} item`, c: [{ v: hr(l), sat: !i && tb ? `+ ${rp(hr(tb))} / item di atas ${N}` : undefined }] }));
    if (tb && !utama.length) dok.push({ n: ub(tb) || nm(tb), s: `per item di atas ${N}`, c: [{ v: hr(tb) }] });
    const gk = ['cooe', 'cook', 'kar', 'pick', 'ext', 'book', 'fee', 'fum', 'fumx', 'lain'];
    dok.push(...tm('pib').map(x => ({ n: x.n, s: x.s, c: [{ v: x.v }] })), ...gk.flatMap(k => its(k)).map(l => ({ n: ub(l) || nm(l), s: sat(l), c: [{ v: hr(l) }] })), ...gk.flatMap(k => tm(k)).map(x => ({ n: x.n, s: x.s, c: [{ v: x.v }] })));
    const tabel = (judul, judulEn, i, iEn, kepala, rows) => {
      const w = kepala.length === 2 ? 150 : 210;
      return { jenis: 'tabel', dp: true, headSendiri: true, alir: true, kelas: `dz dz-n${kepala.length} dz-cc`, cap: judul, dz: { l: '', lEn: '', v: judul, vEn: judulEn, i, iEn },
        kolom: [{ h: 'No', hEn: 'No.', w: 34, a: 'c' }, { h: 'Layanan', hEn: 'Service', w: 640 - w * kepala.length, a: 'l' }, ...kepala.map(([h, hEn, a]) => ({ h, hEn, w, a }))],
        baris: rows.map((x, k) => ({ k: k % 2 ? 'dz-z' : '', c: [{ dp: 'no', v: String(k + 1) }, { dp: 'dz', tr: 1, o: '', d: x.n, lb: [], nt: x.s, ntEn: x.s }, ...x.c.map(c => ({ v: c.v || '—', rp: /^[\d.,]+$/.test(c.v), a: 'r', sat: c.sat }))] })) };
    };
    const blok = [], atas = [...laut, ...air];
    if (atas.length) {
      /* jalur tanpa harga sama sekali tidak ikut jadi kolom */
      const isi = lanes.map((_, j) => atas.some(r => r.c[j].v)), kol = (eks ? [['Tarif', 'Rate', 'r']] : [['Green line', 'Green line', 'r cc-g'], ['Red line', 'Red line', 'r cc-r']]).filter((_, j) => isi[j]);
      atas.forEach(r => { r.c = r.c.filter((_, j) => isi[j]); });
      const pel = String(st.info.port || 'Tanjung Priok').split(',')[0].trim().replace(/^Tanjung\s+/i, 'Tj. '), bdr = String(st.info.bandara || 'Soekarno-Hatta (CGK)'), ud = (/\(([^)]+)\)/.exec(bdr) || [0, bdr])[1];
      const tmp = [laut.length ? pel : '', air.length ? ud : ''].filter(Boolean);
      if (kol.length) blok.push(tabel(`Customs clearance ${eks ? 'ekspor' : 'impor'} · ${tmp.join(' dan ')}`, `${eks ? 'Export' : 'Import'} customs clearance · ${tmp.join(' and ')}`, eks ? '' : 'per jalur', eks ? '' : 'per lane', kol, atas));
    }
    if (dok.length) { const n = namaBlokCC(st, CC_GRUP.lain); blok.push(tabel(n || 'Dokumen dan layanan lain', n || 'Documents and other services', '', '', [['Tarif', 'Rate', 'r']], dok)); }
    return { blok, info: [], catatan: [], skUtuh: true };
  },
  formTambah(st, cfg, g) {
    const gk = CC_GRUP_KEY[g];
    if (!gk) return '';
    const items = (st.tambahanCC || {})[gk] || [];
    let h = '';
    if (items.length) {
      h += '<div class="fl-tb-list">';
      items.forEach((it, i) => {
        h += `<div class="fl-tb-item"><div class="fl-tb-item__info"><b>${esc(it.nama)}</b><small>${esc(it.satuan)}</small></div>`;
        h += `<label class="fl-kotak fl-tb-item__harga"><small>Harga jual</small>${inpAngka(`tambahanCC.${esc(gk)}.${i}.harga`, it.harga, 'isi')}</label>`;
        h += `<button type="button" class="fl-x" data-fla="cc-tb-hapus" data-flx="${esc(gk)}|${esc(it.id)}" title="Hapus">×</button></div>`;
      });
      h += '</div>';
    }
    if (UI.ccTambah === gk) {
      h += `<div class="fl-tb-form" data-flcctb="${esc(gk)}">
        <label class="fl-f"><span>Nama layanan</span><input data-cctb="nama" placeholder="Nama layanan baru" autocomplete="off"></label>
        <div class="fl-grid2">
          <label class="fl-f"><span>Harga jual (Rp)</span><input data-cctb="harga" data-rp data-fn="1" inputmode="decimal" placeholder="0" autocomplete="off"></label>
          <label class="fl-f"><span>Satuan</span><input data-cctb="satuan" placeholder="per KG" autocomplete="off" value="per shipment"></label>
        </div>
        <div class="fl-baris-tombol">
          <button type="button" class="mr-btn mr-btn--utama mr-btn--kecil" data-fla="cc-tb-simpan" data-flx="${esc(gk)}">+ Tambah ke penawaran</button>
          <button type="button" class="mr-btn mr-btn--kecil" data-fla="cc-tb-tutup">Batal</button>
        </div></div>`;
    } else {
      h += `<button type="button" class="fl-tambah fl-tambah--kecil" data-fla="cc-tb-buka" data-flx="${esc(gk)}">+ Tambah Layanan Manual</button>`;
    }
    return h;
  },
  aksiKhusus(a, x, st) {
    if (a === 'blok-ubah') { UI.ubahBlok = String(x); setTimeout(() => { const i = document.querySelector('[data-flblok]'); if (i) { i.focus(); i.select(); } }, 0); return true; }
    if (a === 'blok-selesai') { UI.ubahBlok = null; return true; }
    if (a === 'blok-reset') { const k = CC_GRUP_KEY[String(x)]; if (st.namaBlokCC && k) delete st.namaBlokCC[k]; UI.ubahBlok = null; return true; }
    if (a === 'cc-arah') { st.info.arah = String(x); return true; }
    if (a === 'cc-bagian') { const ks = x === 'udara' ? ['gag', 'gar'] : ['gl', 'gr'], mati = ks.every(k => st.off && st.off[CC_GRUP[k]]); st.off = st.off || {}; ks.forEach(k => { if (mati) delete st.off[CC_GRUP[k]]; else st.off[CC_GRUP[k]] = true; }); return true; }
    if (a === 'cc-tb-buka') { UI.ccTambah = String(x); return true; }
    if (a === 'cc-tb-tutup') { UI.ccTambah = null; return true; }
    if (a === 'cc-tb-hapus') {
      const [gk, id] = String(x).split('|');
      if (st.tambahanCC && st.tambahanCC[gk]) {
        st.tambahanCC[gk] = st.tambahanCC[gk].filter(it => it.id !== id);
        if (!st.tambahanCC[gk].length) delete st.tambahanCC[gk];
      }
      return true;
    }
    if (a === 'cc-tb-simpan') {
      const gk = String(x);
      const form = document.querySelector(`[data-flcctb="${CSS.escape(gk)}"]`);
      const nama = (form && form.querySelector('[data-cctb="nama"]') || {}).value || '';
      const harga = num((form && form.querySelector('[data-cctb="harga"]') || {}).value) || 0;
      const satuan = ((form && form.querySelector('[data-cctb="satuan"]') || {}).value || 'per shipment').trim() || 'per shipment';
      if (!nama.trim()) return false;
      if (!st.tambahanCC) st.tambahanCC = {};
      if (!st.tambahanCC[gk]) st.tambahanCC[gk] = [];
      st.tambahanCC[gk].push({ id: uidF('tc'), nama: nama.trim(), harga, satuan });
      UI.ccTambah = null;
      return true;
    }
    return false;
  },
  cek(st) { return P.cek(st, this); }
};
/* Gudang PLB (20 Des 2026): mesin 'plb' di bawah (blok A-H, S&K dinamis, lampiran foto). Kesepakatan: docs/kesepakatan/quotation-plb.md */
LINI.gudang_plb = { key: 'gudang_plb', mesin: 'plb', liniKey: 'gudang_plb', nama: 'Gudang PLB', judul: 'Penawaran Jasa Gudang PLB', ket: 'Customs clearance, handling, lift on/off, storage, trucking, layanan lain, dan overtime PLB; blok bersaklar, S&K dinamis, lampiran foto.', katLini: 'gudang_plb' };

/* ============================ SEWA CONTAINER EMPTY (MT): baris bebas seperti Depo ============================ */
/* Periode diketik bebas di tiap baris (hanya label di PDF). Modal dari data vendor menjadi referensi per baris. LOLO jadi butir S&K otomatis. */
const TIPE_SCE = [
  ['Dry standard', '10 ft', 150000, 600000, 1000000, 200000], ['Dry standard', '20 ft', 250000, 750000, 1500000, 200000], ['Dry standard', '21 ft', 300000, 900000, 1800000, 200000], ['Dry standard', '20 HC', 300000, 900000, 1800000, 200000],
  ['Dry standard', '40 ft', 450000, 1000000, 3000000, 300000], ['Dry standard', '40 HC', 500000, 1500000, 3500000, 300000], ['Dry standard', '45 HC', 550000, 1800000, 4000000, 300000],
  ['Open side', '20 ft', 450000, 1000000, 3000000, 300000], ['Open side', '40 HC', 650000, 2000000, 5000000, 300000], ['Flat rack', '20 ft', 500000, 2000000, 6000000, 300000], ['Flat rack', '40 ft', 800000, 3000000, 9000000, 300000],
  ['Open top, pakai terpal', '20 ft', 550000, 1800000, 4000000, 300000], ['Open top, pakai terpal', '40 ft', 650000, 2000000, 6000000, 300000], ['Open top, tanpa terpal', '20 ft', 450000, 1500000, 3000000, 300000], ['Open top, tanpa terpal', '40 ft', 550000, 1700000, 5000000, 300000],
  ['Isotank T11 / IMO 1 (24 KL)', '24 KL', 400000, null, 10000000, null], ['Isotank T11 / IMO 1 (25 KL)', '25 KL', 450000, null, 10500000, null], ['Isotank T11 / IMO 1 (26 KL)', '26 KL', 500000, null, 11000000, null]
].map(([g, n, h, m, b, lolo], i) => ({ key: 'b' + i, g, n, h, m, b, lolo }));
const PERIODE_SCE = ['Harian', 'Mingguan', 'Bulanan'];
const jenisPeriode = t => { const x = normT(t); return /bulan|month|bln/.test(x) ? 'b' : /minggu|week|mgg/.test(x) ? 'm' : /hari|day|harian/.test(x) ? 'h' : ''; };
const NAMA_SCE = [...new Set(TIPE_SCE.map(t => t.g))];
const PER_KOL = { harian: 'h', mingguan: 'm', bulanan: 'b' };
const SAT_PERIODE = { h: 'per hari', m: 'per minggu', b: 'per bulan' };
const LABEL_PER = { h: 'Harian', m: 'Mingguan', b: 'Bulanan' };
const barisSce = (tipe, ukuran) => ({ tipe, ukuran, harian: '', mingguan: '', bulanan: '', ket: '' });
/* baris lama (periode + harga satu kolom) dibaca sebagai satu periode */
const hargaSce = r => { if (r.harian || r.mingguan || r.bulanan) return { harian: num(r.harian), mingguan: num(r.mingguan), bulanan: num(r.bulanan) }; const j = jenisPeriode(r.periode); return { harian: j === 'h' ? num(r.harga) : 0, mingguan: j === 'm' ? num(r.harga) : 0, bulanan: j === 'b' ? num(r.harga) : 0 }; };
function modalSce(r, kol) {
  const tipe = normT(r.tipe), uk = normT(r.ukuran), j = PER_KOL[kol] || jenisPeriode(r.periode); if (!tipe || !j) return null;
  const hit = TIPE_SCE.find(t => normT(t.g) === tipe && normT(t.n) === uk) || TIPE_SCE.find(t => normT(t.g + ' ' + t.n) === normT(r.tipe + ' ' + r.ukuran));
  const mr = hit ? null : modalMR('sewa_container_empty', `${r.tipe} ${r.ukuran}`.trim());
  const v = hit ? hit[j] : mr; return ada(v) ? v : null;
}
LINI.sewa_container_empty = { key: 'sewa_container_empty', mesin: 'tabel', liniKey: 'sewa_container_empty', nama: 'Sewa Container Empty', judul: 'Penawaran Sewa Container Empty',
  ket: 'Satu tabel per tipe container. Harga harian, mingguan, dan bulanan diisi di tiap baris. LOLO ditulis di syarat dan ketentuan.',

  bagian: [{ judul: 'A. Tarif sewa container', sub: 'Harga per periode diisi di tiap baris', kelompokTipe: true, baris: [barisSce('Dry standard', '20 ft'), barisSce('Dry standard', '40 ft')],
    kolom: [{ k: 'tipe', nama: 'Tipe container', ph: 'Dry standard', opsi: NAMA_SCE }, { k: 'ukuran', nama: 'Ukuran', ph: '20 ft', opsi: ['10 ft', '20 ft', '21 ft', '20 HC', '40 ft', '40 HC', '45 HC'] }, { k: 'harian', nama: 'Harian (Rp)', num: true }, { k: 'mingguan', nama: 'Mingguan (Rp)', num: true }, { k: 'bulanan', nama: 'Bulanan (Rp)', num: true }, { k: 'ket', nama: 'Keterangan', ph: 'Opsional' }] }],
  modalSel: (r, k) => modalSce(r, k.k),
  namaSel: (r, k) => `Sewa container ${r.tipe || ''} ${r.ukuran || ''} (${LABEL_PER[PER_KOL[k.k]]})`.replace(/\s+/g, ' ').trim(),
  baris(st) { const out = []; (st.rows[0] || []).forEach(r => { const h = hargaSce(r); ['harian', 'mingguan', 'bulanan'].forEach(kol => { const j = PER_KOL[kol]; if (!(h[kol] > 0)) return; out.push({ item: `Sewa container ${r.tipe || ''} ${r.ukuran || ''} (${LABEL_PER[j]})`.replace(/\s+/g, ' ').trim(), satuan: SAT_PERIODE[j], jual: h[kol], modal: modalSce(r, kol), desk: r.ket || '', bagian: 'Tarif sewa container' }); }); }); return out; },
  /* kartu seragam: satu baris per container, keterangan di kolom Catatan (desain B, 22 Des 2026), harga harian, mingguan, bulanan berdampingan; urut per tipe */
  dok(st) {
    const grup = new Map(), PK = ['harian', 'mingguan', 'bulanan'];
    (st.rows[0] || []).forEach(r => { const h = hargaSce(r); if (!PK.some(k => h[k] > 0)) return; const g = r.tipe || '—'; (grup.get(g) || grup.set(g, []).get(g)).push({ r, h }); });
    const baris = [...grup.values()].flat().map(({ r, h }) => ({ c: [{ v: `${r.tipe || ''} ${r.ukuran || ''}`.trim() || '—', b: true, sat: String(r.ket || '').trim() }, ...PK.map(k => h[k] > 0 ? { v: angkaDok(h[k]), a: 'r', rp: true } : { v: '—', a: 'r' })] }));
    if (!baris.length) return { blok: [], info: [], catatan: [] };
    const { ct, ...k } = kolCatatan([{ h: 'Tipe container', w: 230, a: 'l' }, ...['Harian', 'Mingguan', 'Bulanan'].map(h => ({ h, w: 152, a: 'r' }))], baris, [150, 162, 122, 122, 128]);
    return { blok: [{ jenis: 'tabel', q2: true, alir: true, kelas: `isl-kartu isl-kartu--dep g-b g-3${ct ? ' g-ct' : ''}`, headSendiri: true, huruf: 'A', cap: 'Tarif sewa container', sub: 'Per unit', ...k }], info: [], catatan: [] };
  },
  tnc(st) {
    const rows = (st.rows[0] || []).filter(r => num(r.harga) > 0), js = new Set(rows.map(r => jenisPeriode(r.periode))), items = [];
    if (js.has('b')) items.push('Tarif periode bulanan sudah termasuk LOLO.');
    if (js.has('h') || js.has('m')) items.push('Tarif periode harian dan mingguan belum termasuk LOLO.');
    return items.length ? [{ judul: 'Syarat dan ketentuan LOLO', items }] : [];
  },
  cek(st) {
    const rows = st.rows[0] || [], isi = rows.filter(r => num(r.harga) > 0), g = [], w = [];
    if (!isi.length) g.push('Isi minimal satu tarif sewa container.');
    isi.forEach((r, i) => { if (!String(r.periode || '').trim()) g.push(`Baris ${i + 1}: periode wajib diisi (harian, mingguan, bulanan, atau tulisan sendiri).`); else if (!jenisPeriode(r.periode)) w.push(`Baris ${i + 1}: periode "${r.periode}" tidak dikenali sebagai harian, mingguan, atau bulanan, jadi butir LOLO otomatis tidak dibuat untuknya.`); });
    return { galat: g, peringatan: w };
  }
};

/* ============================ MESIN 4: TRUCKING DISTRIBUSI (mobil kecil) ============================ */
const ASAL_AWAL = ['Jakarta (Gudang Marunda)', 'Bekasi (Gudang Cikarang)'];
/* saran harga dari Master Rute > Daftar harga (override > hitungan), hanya bila asal cocok Lokasi dan tujuan cocok kab/kota; modul dimuat sekali, baru terisi sesudah data siap */
const KELAS_MR = { 'Blind Van': 'bv', CDE: 'cde', CDD: 'cdd', FUSO: 'fu', Tronton: 'tr' };
function saranMRInfo(asal, tujuan, k) {
  if (!asal || !tujuan || !k) return null; const M = window.ISLMasterRute;
  if (!M || !M.hargaSaran) { if (!saranRute.muat) { saranRute.muat = 1; import('./master-rute-harga.js').then(m => m.siapkanSaran()).catch(() => { }); } return null; }
  try { const si = M.hargaSaranInfo && M.hargaSaranInfo(asal, tujuan, k); if (si && si.v > 0) return si; const v = M.hargaSaran(asal, tujuan, k); if (v > 0) return { v }; const j = M.hargaJual && M.hargaJual(asal, tujuan, k); return j || null; } catch (er) { return null; } /* master: hitungan langsung; sales (dan cadangan): harga jual tersimpan mr_harga_jual */
}
function saranRute(asal, tujuan, k) { const i = saranMRInfo(asal, tujuan, k); return i ? i.v : null; }
/* tanda kecil bila harga jual tersimpan sudah lebih dari 30 hari; hanya saat kolom kosong (saran tampil sebagai placeholder) */
const tagUsang = (i, kosong) => i && i.usang && kosong ? `<small class="fl-usang" title="Harga dihitung ${new Date(i.t).toISOString().slice(0, 10)}">perlu diperbarui</small>` : '';
/* sumber pemenang rekomendasi (hanya master/admin) di title kolom harga */
const titleSumber = i => i && i.src ? ` title="Saran harga: ${esc(i.src)}"` : '';
const saranTrailerInfo = (rute, kol) => { const p = String(rute || '').split(/\s+[–-]\s+/).map(x => x.trim()).filter(Boolean); return p.length >= 2 ? saranMRInfo(p[0], p[p.length - 1], kol === 'h40' ? 'tt' : 'te') : null; };
const saranTrailer = (rute, kol) => { const i = saranTrailerInfo(rute, kol); return i ? i.v : null; };
function modalTrucking(asal, tujuan, kelas) {
  const mr = C().MR ? C().MR() : null; if (!mr || !mr.tarif) return null;
  const t = mr.tarif.filter(x => x.liniBisnisId === 'distribusi_kecil' && x.aktif !== false && ada(x.modal) && x.dimensi && normT(x.dimensi.tujuan) && normT(tujuan).includes(normT(x.dimensi.tujuan)) && (!x.dimensi.kendaraan || normT(x.dimensi.kendaraan) === normT(kelas)));
  return t.length ? Math.max(...t.map(x => Number(x.modal))) : null;
}
/* tipe unit (kelas) yang dicentang untuk quotation ini; default semua aktif */
/* varian long (CDE Long, CDD Long) tersedia sebagai kolom tetapi baru tampil di PDF bila dicentang */
const KELAS_MATI_AWAL = new Set(['CDE Long', 'CDD Long']);
const kelasOn = (st, k) => (st.tipe && st.tipe[k] !== undefined) ? st.tipe[k] !== false : !KELAS_MATI_AWAL.has(k);
/* rute satu kolom: diketik bebas di kolom tujuan (tanpa asal default) */
const ruteDari = r => r.tujuan || r.asal || '—';
/* tarif minimum Distribusi = harga vendor tertinggi di Master Rate untuk tujuan dan kelas kendaraan ini (+ markup lini), dibulatkan ke atas Rp1.000 */
const minDstAktif = () => (C().tarifMinAktif ? C().tarifMinAktif('distribusi_kecil') : true);
const minDstSpek = (r, k) => String(r.tujuan || '').trim() ? { nama: r.tujuan, dim: { kendaraan: k, kunci: normT(k) } } : null;
/* Isi cepat template Distribusi (8 Nov 2026): rute dalam kota dengan pick up Jakarta, kelas Blind Van sampai Tronton. Master mengubah pick up, rute, dan harga di Pengaturan > Template lini (PENG.isiCepat); harga kosong memakai tarif minimum Master Rate. */
const ISI_CEPAT_AWAL = { pickup: 'Jakarta', rute: ['Jakarta', 'Bogor', 'Depok', 'Tangerang', 'Bekasi', 'Cikarang', 'Cikampek', 'Serang', 'Legok', 'Cikupa'].map(n => ({ n, h: {} })) };
const isiCepatTpl = () => { const v = C().isiCepatAtur ? C().isiCepatAtur('distribusi_kecil') : null; return v && Array.isArray(v.rute) && v.rute.length ? v : ISI_CEPAT_AWAL; };
FL.isiCepatAwal = () => JSON.parse(JSON.stringify(ISI_CEPAT_AWAL)); FL.isiCepatTpl = isiCepatTpl; FL.kelasIsiCepat = () => (daftarBody().find(x => x.key === 'boxdry') || { kelas: [] }).kelas;
/* rencana: rute baru ditambahkan, baris yang sudah ada hanya diisi sel kosongnya; harga template, lalu tarif minimum bila template kosong */
function rencanaTemplat(st, K) {
  const t = isiCepatTpl(), bl = st.bodies[K], skm = bl.skema || '', b = daftarBlok(st).find(z => z.key === K), kls = b.kelas, nm = x => String(x || '').trim().toLowerCase();
  const ada0 = (bl.rows || []).filter(isiBaris), skemaBaru = !ada0.length && !skm ? 'tetap' : skm, pk = skemaBaru === 'tetap' ? ((ada0[0] || {}).asal || t.pickup) : skemaBaru === 'pasangan' ? t.pickup : '';
  const baru = [], isi = []; let dariTpl = 0, dariMin = 0;
  t.rute.forEach(rt => {
    const tujuan = String(rt.n || '').trim(); if (!tujuan) return;
    let r = ada0.find(x => nm(x.tujuan) === nm(tujuan)); const lama = !!r; if (!r) { r = { ...barisBaru(null, pk), tujuan }; }
    const h = {}; kls.forEach(k => { if (num((r.h || {})[k]) > 0) return; const v = num((rt.h || {})[k]); if (v > 0) { h[k] = v; dariTpl++; return; } const i = minDstInfo({ ...r, tujuan }, k); if (i && ada(i.min) && i.min > 0) { h[k] = i.min; dariMin++; return; } const sm = saranRute(r.asal || pk, tujuan, KELAS_MR[k]); if (sm) { h[k] = sm; dariMin++; } });
    if (!lama) baru.push({ r, h }); else if (Object.keys(h).length) isi.push({ r, h });
  });
  return { pk, skemaBaru, baru, isi, dariTpl, dariMin, kls, ada0 };
}
const minDstInfo = (r, k) => { if (!minDstAktif()) return null; const sp = minDstSpek(r, k); return sp ? (tarifMinimumInfo('distribusi_kecil', sp.nama, sp.dim) || { min: null }) : null; };
/* skema pengiriman per tipe body: 'tetap' = satu pick up ke banyak tujuan (pita pick up), 'pasangan' = rute berpasangan asal → tujuan, kosong = tanpa keterangan pick up (draf lama) */
const SKEMA = [['', 'Tanpa keterangan pick up'], ['tetap', 'Satu pick up, banyak tujuan'], ['pasangan', 'Rute berpasangan (asal → tujuan)']];
const ruteSkema = (r, skema) => skema === 'pasangan' && r.asal && r.tujuan ? `${r.asal} → ${r.tujuan}` : ruteDari(r);
/* kapasitas bawaan tiap kelas unit (tampil di bawah nama kolom di PDF); bisa diubah per quotation */
const KAPASITAS = { 'Blind Van': '1 ton · 2 cbm', CDE: '2 ton · 4 cbm', 'CDE Long': '2,5 ton · 14 cbm', CDD: '4 ton · 15 cbm', 'CDD Long': '5 ton · 22 cbm', FUSO: '8 ton · ±30 cbm', Tronton: '12 ton · 50–55 cbm' };
const kapDari = (st, k) => String(((st.kap || {})[k] ?? KAPASITAS[k]) || '').trim();
/* harga FOT: TKBM dan asuransi tidak termasuk kecuali rute ditandai "Termasuk" */
const TERMASUK_OPSI = [['', 'Tidak termasuk'], 'Termasuk'];
const barisBaru = (last, asal) => ({ asal: last ? last.asal : (asal || ''), tujuan: '', service: last ? last.service : 'Reguler', tkbm: last ? (last.tkbm || '') : '', asuransi: last ? (last.asuransi || '') : '', h: {}, ket: '' });
MESIN.trucking = {
  awal() { return { bodies: { boxdry: { on: true, skema: 'tetap', rows: [barisBaru(null)] } } }; },
  asalOpsi(st) { const s = new Set(ASAL_AWAL); Object.values(st.bodies).forEach(b => (b.rows || []).forEach(r => { if (r.asal) s.add(r.asal); })); return [...s]; },
  html(st) {
    /* UI input Distribusi (desain B, 5 Nov 2026): tab tipe body, chip pengaturan (pick up, skema, unit), grid spreadsheet dengan kolom tujuan tetap, dan panel baris dipilih. HP dan desktop memakai DOM yang sama. */
    const sk = skTipeMaster('distribusi_kecil'), edit = bisaEdit();
    const onB = x => !!(st.bodies[x.key] && st.bodies[x.key].on), daftar = daftarBlok(st).filter(onB);
    if (!daftar.some(x => x.key === UI.bodyAktif)) UI.bodyAktif = (daftar[0] || {}).key;
    const b = daftar.find(x => x.key === UI.bodyAktif) || null, K = b && b.key, s = st.bodies[K] || { on: false, rows: [] }, rows = s.rows || [], skm = s.skema || '';
    const kls = b ? b.kelas.filter(k => kelasOn(st, k)) : [], ka = kls.includes(UI.kelasAktif) ? UI.kelasAktif : kls[0];
    const nTuj = x => ((st.bodies[x.key] || {}).rows || []).filter(r => String(r.tujuan || '').trim()).length;
    const tab = (x, i) => `<button type="button" class="fl-dsb__tab" aria-pressed="${x.key === K}" data-fla="dsbBody" data-flx="${esc(x.key)}"><span class="fl-dsb__let">${huruf(i)}</span>${esc(judulBlok(st, x))}<small>${nTuj(x)}</small></button>`;
    /* panel "+ Blok": isinya sama dengan pengaturan blok pertama (tipe body, skema pick up, pick up) */
    const nb = edit ? (UI.blokBaru || (!daftar.length ? (UI.blokBaru = { tipe: 'boxdry', skema: 'tetap', pickup: '', judul: '' }) : null)) : null;
    const panelBaru = !nb ? '' : `<div class="fl-dsb__pn fl-dsb__nb"><div class="fl-sub-h" style="margin:0">Blok baru (${huruf(daftar.length)})</div>
      <div class="fl-mut">Tipe body</div><div class="fl-dsb__opt">${daftarBody().map(t => `<button type="button" class="fl-chipbtn" aria-pressed="${nb.tipe === t.key}" data-fla="bbTipe" data-flx="${esc(t.key)}">${esc(t.nama)}</button>`).join('')}</div>
      <div class="fl-mut">Skema pick up</div><div class="fl-dsb__opt">${SKEMA.map(([v, l]) => `<button type="button" class="fl-chipbtn" aria-pressed="${nb.skema === (v || 'polos')}" data-fla="bbSkema" data-flx="${v || 'polos'}">${esc(l)}</button>`).join('')}</div>
      ${nb.skema === 'tetap' ? `<label class="fl-f"><span>Pick up (berlaku untuk semua tujuan di blok ini)</span><input data-fli="bb-pick" list="fl-dl-asal" value="${esc(nb.pickup || '')}" placeholder="mis. Jakarta (Gudang Marunda)" autocomplete="off"></label>` : ''}
      <label class="fl-f"><span>Judul blok (opsional, tampil di PDF)</span><input data-fli="bb-judul" value="${esc(nb.judul || '')}" placeholder="${esc((daftarBody().find(t => t.key === nb.tipe) || {}).nama || '')}" autocomplete="off"></label>
      <div class="fl-baris-tombol"><button type="button" class="mr-btn mr-btn--utama mr-btn--kecil" data-fla="blokBuat">Buat blok ${huruf(daftar.length)}</button>${daftar.length ? '<button type="button" class="mr-btn mr-btn--kecil" data-fla="blokBatal">Batal</button>' : ''}</div></div>`;
    const chip = (p, label) => `<button type="button" class="fl-chipbtn fl-dsb__chip" aria-pressed="${UI.dsbPanel === p}" data-fla="dsbPanel" data-flx="${p}">${label}</button>`;
    const formTipe = !(edit && bisaKatalog() && UI.addTipe) ? '' : `<div class="fl-dsb__pn"><div class="fl-kat__form" data-flkat="tipe"><div class="fl-mut">Tipe kendaraan baru</div><label class="fl-f"><span>Nama tipe</span><input data-kf="nama" placeholder="Container chassis" autocomplete="off"></label><label class="fl-f"><span>Kelas kendaraan (pisahkan dengan koma)</span><input data-kf="kelas" placeholder="CDE, CDD, Tronton" autocomplete="off"></label>
        <div class="fl-baris-tombol"><button type="button" class="mr-btn mr-btn--utama mr-btn--kecil" data-fla="kat-simpan" data-flg="tipe">Simpan tipe</button><button type="button" class="mr-btn mr-btn--kecil" data-fla="tipe-batal">Batal</button></div></div>
        <div class="fl-baris-tombol"><button type="button" class="mr-btn mr-btn--utama mr-btn--kecil" data-fla="kat-simpan" data-flg="tipe">Simpan tipe</button><button type="button" class="mr-btn mr-btn--kecil" data-fla="tipe-batal">Batal</button></div></div>`;
    let h = `<div class="fl-dsb"><div class="fl-dsb__tabs">${daftar.map(tab).join('')}${edit ? `<button type="button" class="fl-dsb__tab fl-dsb__tab--baru" aria-pressed="${!!nb}" data-fla="blokBuka">+ Blok</button>` : ''}${edit && bisaKatalog() ? '<button type="button" class="fl-dsb__tab" data-fla="tipe-buka">+ Tipe</button>' : ''}</div>${panelBaru}${formTipe}${datalist('fl-dl-asal', this.asalOpsi(st))}`;
    if (!b) return h + '<div class="fl-kartu"><div class="fl-mut">Belum ada blok. Pilih tipe body dan skema pick up di atas, lalu buat blok pertama.</div></div></div>' + htmlKalkulator(st);
    const pick = rows.length ? (rows[0].asal || '') : (s.pickup || ''), skLabel = (SKEMA.find(z => z[0] === skm) || SKEMA[0])[1];
    const sel = (() => { const [bk, n] = String(UI.barisAktif || '').split('.'); return bk === K && rows[+n] ? +n : 0; })();
    const terisi = k => rows.filter(r => num((r.h || {})[k]) > 0).length;
    /* kelas yang dipakai = punya minimal satu harga atau dicentang sendiri; kolom bawaan yang kosong semua tidak dihitung sebagai harga kosong */
    const pakai = kls.filter(k => terisi(k) > 0 || (st.tipe && st.tipe[k] === true));
    const kosong = rows.reduce((n, r) => n + pakai.filter(k => !(num((r.h || {})[k]) > 0)).length, 0), rendahN = rows.reduce((n, r) => n + kls.filter(k => this.rendah(r, k)).length, 0), lengkap = rows.filter(r => String(r.tujuan || '').trim() && pakai.length && pakai.every(k => num((r.h || {})[k]) > 0)).length;
    const barisKosong = rows.filter(r => !String(r.tujuan || '').trim() && !String(r.ket || '').trim() && !Object.values(r.h || {}).some(v => num(v) > 0)).length;
    const ubahBuka = ['ubah', 'pick', 'skema', 'unit'].includes(UI.dsbPanel), skPendek = skm === 'tetap' ? 'Satu pick up' : skm === 'pasangan' ? 'Berpasangan' : 'Tanpa pick up';
    /* judul blok di atas formulir: klik ✎ untuk ubah di tempat, tersimpan di bodies.K.judul (tampil di tab dan PDF) */
    const ubahNama = edit && UI.ubahNamaDsb, namaTipe = (daftarBody().find(t => t.key === tipeBlok(K)) || {}).nama || '';
    h += `<div class="fl-bagian fl-bagian--h fl-dsb__judul"><span class="fl-grup-nama">${huruf(daftar.indexOf(b))}. ${ubahNama ? inpTeks(`bodies.${K}.judul`, (st.bodies[K] || {}).judul || '', judulBlok(st, b), 'class="fl-u" data-flblok="1" aria-label="Nama blok"') : `<span>${esc(judulBlok(st, b))}</span>`}</span>${edit ? (ubahNama ? `<button type="button" class="fl-ikon" data-fla="dsbNamaSelesai" aria-label="Selesai mengubah nama blok" title="Selesai (Enter)">${IKON_CEK}</button>` : `<button type="button" class="fl-x fl-x--teks" data-fla="dsbNamaUbah" aria-label="Ubah nama blok ${esc(judulBlok(st, b))}" title="Ubah nama blok: tampil di tab dan PDF">✎ Ubah nama</button>`) : ''}</div>
    <div class="fl-mut">Tampil di tab dan PDF. Kosong = nama tipe (${esc(namaTipe)})</div>`;
    h += `<button type="button" class="fl-dsb__ring" aria-expanded="${ubahBuka}" data-fla="dsbPanel" data-flx="${ubahBuka ? UI.dsbPanel : 'ubah'}"><span>${skm === 'tetap' ? '📍 <b>' + (pick ? esc(pick) : 'Pick up belum diisi') + '</b> · ' : ''}${skPendek} · Unit ${kls.length}</span><em>${ubahBuka ? 'Tutup' : 'Ubah'}</em></button>
      ${ubahBuka ? `<div class="fl-dsb__chips">${skm === 'tetap' ? chip('pick', '📍 ' + (pick ? esc(pick) : 'Pick up belum diisi')) : ''}${chip('skema', esc(skLabel) + ' ▾')}${chip('unit', '⚙ Unit ' + kls.length)}</div>` : ''}
      <div class="fl-dsb__bar">${edit ? `<button type="button" class="fl-chipbtn" data-fla="tujuan-tambah" data-flx="${esc(K)}">+ Tambah baris</button>${chip('cepat', '⚡ Isi cepat ▾')}${chip('blok', '⋮ Blok')}${barisKosong ? `<button type="button" class="fl-chipbtn fl-dsb__kosong" data-fla="dsbKosong" data-flx="${esc(K)}" title="Hapus baris yang belum berisi tujuan, harga, atau keterangan">🗑 Hapus ${barisKosong} baris kosong</button>` : ''}` : ''}<span class="fl-dsb__sum">${rows.length} tujuan · <b class="is-ok">${lengkap} lengkap</b>${rendahN ? ` · <b class="is-warn">${rendahN} di bawah minimum</b>` : ''}${kosong ? ` · ${kosong} harga kosong` : ''}</span></div>`;
    /* panel pengaturan (satu terbuka sekaligus) */
    if (UI.dsbPanel === 'pick' && skm === 'tetap') h += `<div class="fl-dsb__pn"><label class="fl-f"><span>Pick up (berlaku untuk semua tujuan)</span>${inpTeks(`bodies.${K}.pickup`, pick, 'mis. Jakarta (Gudang Marunda)', 'list="fl-dl-asal"')}</label></div>`;
    if (UI.dsbPanel === 'skema') h += `<div class="fl-dsb__pn"><div class="fl-dsb__opt">${SKEMA.map(([v, l]) => `<button type="button" class="fl-chipbtn" aria-pressed="${skm === v}" data-fla="dsbSkema" data-flx="${v || 'polos'}">${esc(l)}</button>`).join('')}</div><div class="fl-mut">Satu pick up: satu isian Pick up untuk semua tujuan. Berpasangan: asal diisi per baris (mis. Jakarta ke Bandung).</div></div>`;
    if (UI.dsbPanel === 'unit') {
      const sengaja = kls.filter(k => !terisi(k) && st.tipe && st.tipe[k] === true), otomatis = kls.filter(k => !terisi(k) && !(st.tipe && st.tipe[k] === true));
      h += `<div class="fl-dsb__pn"><div class="fl-sub-h" style="margin:0">Tipe unit di tabel dan PDF</div><div class="fl-dsb__opt">${b.kelas.map(k => `<button type="button" class="fl-chipbtn" aria-pressed="${kelasOn(st, k)}" data-fla="tipeKelas" data-flx="${esc(k)}">${kelasOn(st, k) ? '✓ ' : ''}${esc(k)}</button>`).join('')}</div>
        ${sengaja.length ? `<div class="fl-dsb__ket">${esc(sengaja.join(', '))}: dicentang tetapi belum ada harga, kolom tampil kosong (—) di PDF.</div>` : ''}${otomatis.length ? `<div class="fl-dsb__ket fl-dsb__ket--info">${esc(otomatis.join(', '))}: belum ada harga, kolom belum tampil di PDF. Centang ulang kelasnya bila ingin tetap tampil.</div>` : ''}
        <div class="fl-sub-h" style="margin:6px 0 0">Kapasitas (tampil di bawah nama kolom di PDF)</div><div class="fl-grid2">${kls.map(k => `<label class="fl-f"><span>${esc(k)}</span>${inpTeks(`kap.${k}`, (st.kap || {})[k] ?? KAPASITAS[k] ?? '', 'mis. 2 ton · 4 cbm')}</label>`).join('')}</div>
        </div>`;
    }
    if (UI.dsbPanel === 'blok' && edit) h += `<div class="fl-dsb__pn">
      <div class="fl-baris-tombol"><button type="button" class="mr-btn mr-btn--kecil fl-dsb__del" data-fla="blokHapus" data-flx="${esc(K)}">Hapus blok ${esc(huruf(daftar.indexOf(b)))}</button>${b.custom && !b.salinan && bisaKatalog() ? `<button type="button" class="mr-btn mr-btn--kecil" data-fla="kat-hapus" data-flx="${esc(b.kid)}">Hapus tipe dari katalog</button>` : ''}</div></div>`;
    if (UI.dsbPanel === 'cepat' && edit) h += `<div class="fl-dsb__pn">${tipeBlok(K) === 'boxdry' ? `<div class="fl-dsb__opt"><button type="button" class="fl-chipbtn fl-dsb__tpl" data-fla="dstTemplat" data-flx="${esc(K)}" title="Tambah rute Jabodetabek dan harga dari template lini">📍 Isi dari template ${esc(isiCepatTpl().pickup)} (Jabodetabek)</button></div>` : ''}<div class="fl-mut">Isi cepat kolom <b>${esc(ka)}</b> (klik nama kolom di grid untuk memilih kolom lain)</div><div class="fl-dsb__opt">
        <button type="button" class="fl-chipbtn" data-fla="dstSalin" data-flx="${esc(K)}" title="Isi sel kosong dengan harga di atasnya">Salin ke bawah ↓</button>
        ${minDstAktif() ? `<button type="button" class="fl-chipbtn" data-fla="dstMin" data-flx="${esc(K)}" title="Isi sel kosong dengan tarif minimum Master Rate (harga vendor tertinggi untuk tujuan itu)">Isi tarif minimum</button>` : ''}</div>
      <div class="fl-dsb__opt"><span class="fl-dst__pct">sama dengan <select data-fli="src-${esc(K)}">${kls.filter(k => k !== ka).map(k => `<option>${esc(k)}</option>`).join('')}</select> + <input type="number" step="1" value="15" data-fli="pct-${esc(K)}" inputmode="decimal"> %</span><button type="button" class="fl-chipbtn" data-fla="dstIsi" data-flx="${esc(K)}" title="Dibulatkan ke Rp1.000">Terapkan</button></div></div>`;
    /* grid: kolom tujuan beku, geser ke samping untuk kelas lain */
    const tag = (r, ri) => `<button type="button" class="fl-dsb__tags" data-fla="dsbBaris" data-flx="${esc(K)}.${ri}" aria-label="Pilih baris ${esc(r.tujuan || ri + 1)}"><span class="fl-dsb__t fl-dsb__t--${r.service === 'Express' ? 'ex' : 'rg'}">${r.service === 'Express' ? 'EXP' : 'REG'}</span>${r.tkbm === 'Termasuk' ? '<span class="fl-dsb__t fl-dsb__t--ok">T</span>' : ''}${r.asuransi === 'Termasuk' ? '<span class="fl-dsb__t fl-dsb__t--ok">A</span>' : ''}${dropTitik(r).length ? `<span class="fl-dsb__t">MD ${dropTitik(r).length + 2}</span>` : ''}${skm === 'pasangan' && r.asal ? `<span class="fl-dsb__t">${esc(r.asal)}</span>` : ''}</button>`;
    h += `<div class="fl-dsb__main"><div class="fl-dsb__sc"><div class="fl-dsb__g" style="--n:${kls.length}"><div class="fl-dsb__hc fl-dsb__f">Tujuan</div>${kls.map(k => `<button type="button" class="fl-dsb__hc${k === ka ? ' on' : ''}" data-fla="dstKelas" data-flx="${esc(k)}">${esc(k)}<small>${esc(kapDari(st, k))}</small></button>`).join('')}
      ${rows.map((r, ri) => { const P = `bodies.${K}.rows.${ri}`; return `<div class="fl-dsb__r${ri === sel ? ' sel' : ''}"><div class="fl-dsb__f">${inpTeks(`${P}.tujuan`, r.tujuan, 'Tujuan', 'class="fl-dsb__nm"')}${tag(r, ri)}${edit ? `<button type="button" class="fl-x fl-dsb__x" data-fla="tujuan-hapus" data-flx="${esc(K)}.${ri}" aria-label="Hapus baris ${esc(r.tujuan || ri + 1)}" title="Hapus baris ini">×</button>` : ''}</div>${kls.map(k => { let si = null; const i = minDstInfo(r, k), sm0 = saranMRInfo(r.asal || pick, r.tujuan, KELAS_MR[k]), ttx = [i && ada(i.min) ? `Min ${fmtRp(i.min)}` : '', sm0 && sm0.src ? `Saran harga: ${sm0.src}` : ''].filter(Boolean).join(' · '), tt = ttx ? `title="${esc(ttx)}"` : ''; return `<div class="fl-dsb__c${k === ka ? ' on' : ''}">${inpAngka(`${P}.h.${k}`, (r.h || {})[k], ((si = sm0) ? fmt(sm0.v) : '—'), `${this.rendah(r, k) ? 'data-rendah="1"' : ''} ${tt}`)}${tagUsang(si, !num((r.h || {})[k]))}</div>`; }).join('')}</div>`; }).join('')}</div></div>
      ${rows.length ? this.hPanelBaris(st, b, rows, sel, kls, skm, edit) : '<div class="fl-kartu"><div class="fl-mut">Belum ada tujuan. Klik “+ Tambah baris”.</div></div>'}</div>`;
    const skT = satuDua(sk[tipeBlok(K)]);
    if (skT.length) h += `<div class="fl-sk"><b>S&amp;K ${esc(b.nama)} (dari Master Rate)</b><ol>${skT.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>`;
    return h + '</div>' + htmlKalkulator(st);
  },
  /* panel baris dipilih: layanan, TKBM, asuransi, keterangan, tarif minimum per kelas, hapus */
  hPanelBaris(st, b, rows, sel, kls, skm, edit) {
    const K = b.key, r = rows[sel], P = `bodies.${K}.rows.${sel}`;
    const sw = (path, on, label) => `<button type="button" class="fl-dsb__sw" aria-pressed="${on}" data-fla="dstTg" data-flx="${esc(path)}"><span>${label}</span><i></i></button>`;
    const adaMin = kls.some(k => { const i = minDstInfo(r, k); return i && ada(i.min); });
    const mins = !minDstAktif() || !String(r.tujuan || '').trim() ? '' : !adaMin ? '<div class="fl-mut">Belum ada tarif vendor di Master Rate untuk tujuan ini.</div>' : kls.map(k => { const id = `dst~${K}~${sel}~${k}`, i = minDstInfo(r, k); if (!i || !ada(i.min)) return ''; return `<div class="fl-dsb__mr"><span>${esc(k)}</span>${this.hMin(r, k, id)}</div>${UI.minBuka === id ? `<div class="fl-dst__pm">${panelMin({ liniKey: 'distribusi_kecil' }, minDstSpek(r, k), id, i)}</div>` : ''}`; }).join('');
    return `<aside class="fl-dsb__ins"><div class="fl-dsb__ins-h"><b>${esc(r.tujuan || 'Baris ' + (sel + 1))}</b><span class="fl-mut">Baris dipilih</span></div>
      ${skm === 'pasangan' ? `<label class="fl-f"><span>Asal</span>${inpTeks(`${P}.asal`, r.asal, 'Asal, mis. Jakarta', 'list="fl-dl-asal"')}</label>` : ''}
      <div class="fl-dsb__seg"><button type="button" class="${r.service !== 'Express' ? 'is-on' : ''}" data-fla="dstSvc" data-flx="${esc(P)}|Reguler">Reguler</button><button type="button" class="ex ${r.service === 'Express' ? 'is-on' : ''}" data-fla="dstSvc" data-flx="${esc(P)}|Express"${(r.drop || []).length ? ' disabled title="Express tidak tersedia untuk multi drop"' : ''}>Express</button></div>
      ${sw(`${P}.tkbm`, r.tkbm === 'Termasuk', 'TKBM termasuk')}${sw(`${P}.asuransi`, r.asuransi === 'Termasuk', 'Asuransi termasuk')}
      <label class="fl-f"><span>Keterangan</span>${inpTeks(`${P}.ket`, r.ket, 'Keterangan (opsional)')}</label>
      ${(Array.isArray(r.drop) ? r.drop : []).map((t, n) => `<div class="fl-lok__k"><label class="fl-lok__nm"><span>Titik drop ${n + 2}</span>${inpTeks(`${P}.drop.${n}`, t, 'Kota titik drop')}</label>${edit ? `<button type="button" class="fl-x" data-fla="dropHapus" data-flx="${esc(K)}.${sel}.${n}" aria-label="Hapus titik drop" title="Hapus titik drop">×</button>` : ''}</div>`).join('')}
      ${edit ? `<button type="button" class="fl-chipbtn" data-fla="dropTambah" data-flx="${esc(K)}.${sel}" title="Multi drop: tambah titik sesudah tujuan, harga tetap satu paket per rute">+ Titik drop</button>` : ''}
      ${dropTitik(r).length ? `<label class="fl-f"><span>Tarif titik drop mulai titik ke-2 (Rp per titik, semua rute)</span>${inpAngka('dropTarif', st.dropTarif, '0')}</label>` : ''}
      ${mins ? `<div class="fl-dsb__mins"><div class="fl-dsb__mt">Tarif minimum Master Rate</div>${mins}</div>` : ''}
      ${edit ? `<button type="button" class="mr-btn mr-btn--kecil fl-dsb__del" data-fla="tujuan-hapus" data-flx="${esc(K)}.${sel}">Hapus baris ini</button>` : ''}</aside>`;
  },
  rendah(r, k) { const i = minDstInfo(r, k), v = num((r.h || {})[k]); return !!(i && ada(i.min) && v > 0 && v < i.min); },
  hMin(r, k, id) {
    const i = minDstInfo(r, k); if (!i) return ''; if (!String(r.tujuan || '').trim()) return '<div class="fl-dst__mn" data-flo hidden></div>';
    const v = num((r.h || {})[k]), master = lihatInt(), rendah = ada(i.min) && v > 0 && v < i.min;
    const asal = !master ? '' : i.atur ? ' · diatur master' : i.vendor ? ` · ${esc(i.vendor)}` : '';
    const pen = master && bisaEdit() ? `<button type="button" class="fl-min__ed" data-fla="min-buka" data-flx="${esc(id)}" aria-label="Atur tarif minimum" title="Atur tarif minimum untuk semua akun">${IKON_PENSIL}</button>` : '';
    const isi = ada(i.min) && bisaEdit() ? `<button type="button" class="fl-dst__pakai" data-fla="dstPakai" data-flx="${esc(id)}" title="Pakai tarif minimum ini sebagai harga">${rendah ? `▼ Min ${fmtRp(i.min)} (kurang ${fmtRp(i.min - v)})` : `Min ${fmtRp(i.min)}`}</button>` : '<span title="Belum ada tarif vendor di Master Rate untuk tujuan dan kelas ini">Min: belum ada</span>';
    return `<div class="fl-dst__mn${rendah ? ' is-rendah' : ''}" data-flo>${isi}<em>${asal}</em>${pen}</div>`;
  },
  ubah(path, st) {
    const m = /^bodies\.([^.]+)\.pickup$/.exec(path); if (!m) return false;
    const b = st.bodies[m[1]], v = getPath(st, path) || ''; (b.rows || []).forEach(r => { r.asal = v; }); if ((b.rows || []).length) delete b.pickup; return false;
  },
  aksi(a, x, st, cfg, root) {
    if (a === 'tipeKelas') { st.tipe = st.tipe || {}; st.tipe[x] = !kelasOn(st, x); return true; }
    if (a === 'dstPakai') { const [, bk, ri, kl] = String(x).split('~'), r = (st.bodies[bk].rows || [])[+ri], i = r && minDstInfo(r, kl); if (i && ada(i.min)) { r.h = r.h || {}; r.h[kl] = i.min; } return true; }
    if (a === 'dstMin') { const k = UI.kelasAktif; (st.bodies[x].rows || []).forEach(r => { r.h = r.h || {}; const i = minDstInfo(r, k); if (i && ada(i.min) && !(num(r.h[k]) > 0)) r.h[k] = i.min; }); return true; }
    if (a === 'dstKelas') { if (x) UI.kelasAktif = x; return true; }
    if (a === 'blokBuka') { UI.blokBaru = UI.blokBaru ? null : { tipe: tipeBlok(UI.bodyAktif || 'boxdry'), skema: 'tetap', pickup: '', judul: '' }; UI.dsbPanel = null; return true; }
    if (a === 'blokBatal') { UI.blokBaru = null; return true; }
    if (a === 'bbTipe' || a === 'bbSkema' || a === 'blokBuat') {
      const nb = UI.blokBaru; if (!nb) return false;
      const rd = n => { const el = root && root.querySelector(`[data-fli="${n}"]`); return el ? el.value : null; }, pk = rd('bb-pick'), jd = rd('bb-judul'); if (pk !== null) nb.pickup = pk; if (jd !== null) nb.judul = jd;
      if (a === 'bbTipe') { nb.tipe = x; return true; } if (a === 'bbSkema') { nb.skema = x; return true; }
      const t = nb.tipe, d = st.bodies[t], pakaiDasar = !d || (!d.on && !(d.rows || []).some(isiBaris)); let key = t;
      if (!pakaiDasar) { let n = 2; while (st.bodies[t + '@' + n]) n++; key = t + '@' + n; }
      const alamat = nb.skema === 'tetap' ? String(nb.pickup || '').trim() : '', blok = st.bodies[key] = { on: true, skema: nb.skema === 'polos' ? '' : nb.skema, urut: Math.max(0, ...Object.values(st.bodies).map(v => v.urut || 0)) + 1, rows: [barisBaru(null, alamat)] };
      if (String(nb.judul || '').trim()) blok.judul = String(nb.judul).trim();
      UI.bodyAktif = key; UI.blokBaru = null; UI.dsbPanel = null; UI.barisAktif = null; return true;
    }
    if (a === 'blokHapus') { delete st.bodies[x]; UI.dsbPanel = null; UI.barisAktif = null; return true; }
    if (a === 'dsbNamaUbah') { UI.ubahNamaDsb = true; setTimeout(() => { const i = rootEl().querySelector('[data-flblok]'); if (i) { i.focus(); i.select(); } }, 0); return true; }
    if (a === 'dsbNamaSelesai') { UI.ubahNamaDsb = false; return true; }
    if (a === 'dsbBody') { UI.bodyAktif = x; UI.dsbPanel = null; UI.blokBaru = null; UI.barisAktif = null; return true; }
    if (a === 'dsbPanel') { UI.dsbPanel = UI.dsbPanel === x ? null : x; return true; }
    if (a === 'dsbBaris') { UI.barisAktif = x; return true; }
    if (a === 'dsbSkema') { const b = st.bodies[UI.bodyAktif]; if (b) { b.skema = x === 'polos' ? '' : x; if (b.skema === 'tetap' && b.rows && b.rows.length) { const v = b.rows[0].asal || ''; b.rows.forEach(r => { r.asal = v; }); } } UI.dsbPanel = null; return true; }
    if (a === 'dropTambah' || a === 'dropHapus') {
      const [k, i, n] = String(x).split('.'), r = ((st.bodies[k] || {}).rows || [])[+i]; if (!r) return false;
      const dr = Array.isArray(r.drop) ? r.drop.slice() : []; if (a === 'dropTambah') { dr.push(''); r.service = 'Reguler'; } else dr.splice(+n, 1);
      r.drop = dr; return true;
    }
    if (a === 'dstTg') { setPath(st, x, getPath(st, x) === 'Termasuk' ? '' : 'Termasuk'); return true; }
    if (a === 'dstSvc') { const [p, v] = String(x).split('|'); setPath(st, p + '.service', v); return true; }
    if (a === 'dstSalin') { const k = UI.kelasAktif; let last = 0; (st.bodies[x].rows || []).forEach(r => { r.h = r.h || {}; const v = num(r.h[k]); if (v > 0) last = v; else if (last > 0) r.h[k] = last; }); return true; }
    if (a === 'dstIsi') {
      const k = UI.kelasAktif, src = root && root.querySelector(`[data-fli="src-${x}"]`), pct = root && root.querySelector(`[data-fli="pct-${x}"]`), p = Number(pct && pct.value);
      if (!src || !Number.isFinite(p)) return false;
      (st.bodies[x].rows || []).forEach(r => { r.h = r.h || {}; const v = num(r.h[src.value]); if (v > 0) r.h[k] = Math.max(0, Math.round(v * (1 + p / 100) / 1000) * 1000); }); return true;
    }
    if (a === 'body') { const b = st.bodies[x] = st.bodies[x] || { on: false, rows: [] }; b.on = !b.on; if (b.on && !b.skema && !b.rows.length) b.skema = 'tetap'; if (b.on && !b.rows.length) b.rows.push(barisBaru(null)); return true; }
    if (a === 'tujuan-tambah') { const b = st.bodies[x]; b.rows.push(barisBaru((b.rows || []).slice(-1)[0], b.pickup)); UI.bodyAktif = x; UI.barisAktif = x + '.' + (b.rows.length - 1); return true; }
    if (a === 'tujuan-hapus') { const [k, i] = String(x).split('.'), b = st.bodies[k]; b.rows.splice(+i, 1); UI.barisAktif = b.rows.length ? k + '.' + Math.min(+i, b.rows.length - 1) : null; return true; }
    if (a === 'dsbKosong') { const b = st.bodies[x]; b.rows = (b.rows || []).filter(r => String(r.tujuan || '').trim() || String(r.ket || '').trim() || Object.values(r.h || {}).some(v => num(v) > 0)); UI.barisAktif = b.rows.length ? x + '.0' : null; return true; }
    if (a === 'tipe-buka') { UI.addTipe = true; return true; } if (a === 'tipe-batal') { UI.addTipe = false; return true; }
    return false;
  },
  katItem(cfg, grup, v) { const kelas = String(v.kelas || '').split(',').map(x => x.trim()).filter(Boolean); if (!v.nama || !kelas.length) throw new Error('Nama tipe dan minimal satu kelas wajib diisi.'); return { grup: 'tipe', nama: v.nama, kelas, label: v.nama }; },
  setelahSimpanKatalog(st) { UI.addTipe = false; },
  hapusKatalog(st, cfg, id) { Object.keys(st.bodies).filter(k => k === id || k.startsWith(id + '@')).forEach(k => delete st.bodies[k]); },
  aktif(st) { return daftarBlok(st).filter(b => st.bodies[b.key] && st.bodies[b.key].on); },
  baris(st) {
    const out = [];
    this.aktif(st).forEach(b => (st.bodies[b.key].rows || []).forEach(r => b.kelas.filter(k => kelasOn(st, k)).forEach(k => { const j = num((r.h || {})[k]); if (j > 0) out.push({ item: `${judulBlok(st, b)} ${ruteSkema(r, st.bodies[b.key].skema)} ${k}`, satuan: 'per ritase', jual: j, modal: modalTrucking(r.asal, r.tujuan, k), min: (minDstInfo(r, k) || {}).min || null, desk: r.ket || '', bagian: 'Tipe ' + b.nama }); })));
    return out;
  },
  dok(st) {
    /* Desain Distribusi 25 Des 2026 (kanvas disetujui owner): judul origin/rute, tabel zebra berbingkai; unit <= 3 = catatan di samping rute, lebih = bernomor di bawah tabel. */
    const blok = [], berisi = (b, k) => (st.bodies[b.key].rows || []).some(r => num((r.h || {})[k]) > 0);
    this.aktif(st).forEach(b => {
      const sk = st.bodies[b.key].skema || '', semuaRows = st.bodies[b.key].rows || [];
      /* kelas yang dicentang menentukan kolom PDF. Kelas bawaan yang tidak berisi satu harga pun disembunyikan, kecuali pemilik mencentangnya sendiri (tampil kosong "—"). */
      const kelas = b.kelas.filter(k => kelasOn(st, k) && (berisi(b, k) || (st.tipe && st.tipe[k] === true && !(/ long$/i.test(k) && this.aktif(st).some(x => berisi(x, k))))));
      const rows = semuaRows.filter(r => kelas.some(k => num((r.h || {})[k]) > 0)); if (!rows.length || !kelas.length) return;
      const n = kelas.length, rapat = n > 3, hg = rapat ? Math.floor((674 - 34 - 150) / n) : 132;
      /* TKBM dan asuransi: bila SEMUA baris termasuk cukup disebut di judul; bila sebagian, jadi catatan barisnya */
      const FIT = [['tkbm', 'TKBM termasuk', 'TKBM included'], ['asuransi', 'Asuransi termasuk', 'Insurance included']].map(([f, i1, e1]) => ({ f, i1, e1, n: rows.filter(r => r[f] === 'Termasuk').length }));
      const semua = FIT.filter(x => x.n === rows.length), sebagian = FIT.filter(x => x.n > 0 && x.n < rows.length);
      const judul = judulBlok(st, b), grup = sk === 'tetap' ? [...new Set(rows.map(r => r.asal || ''))].map(a => rows.filter(r => (r.asal || '') === a)) : [rows];
      let no = 0;
      grup.forEach((g, gi) => {
        const satu = sk === 'tetap' && !!g[0].asal, pasang = sk === 'pasangan' && g.some(r => r.asal && r.tujuan);   /* draf lama tanpa skema tidak menampilkan asal */
        const baris = [], bawah = [], rute = [];
        g.forEach((r, i) => {
          const md = dropTitik(r), titik = [r.tujuan || r.asal || '—', ...md], via = titik.slice(0, -1);
          const ct = [...(r.ket ? [[r.ket, r.ket]] : []), ...sebagian.filter(x => r[x.f] === 'Termasuk').map(x => [x.i1, x.e1])];
          const note = ct.map(x => x[0]).join(' · '), noteEn = ct.map(x => x[1]).join(' · ');
          const sel = { dp: 'dz', o: pasang && r.tujuan ? r.asal || '' : '', d: titik[titik.length - 1] };
          if (md.length) { if (via.length > 6) { const h = 'ABCDEFGHIJ'[rute.length] || String(rute.length + 1); rute.push({ h, v: [...(sel.o ? [sel.o] : []), ...titik].join(' → ') }); sel.via = `via ${via.length} titik (rute ${h})`; sel.viaEn = `via ${via.length} points (route ${h})`; } else sel.via = sel.viaEn = 'via ' + via.join(', '); }
          else if (r.service === 'Express') sel.ex = 1;   /* multi drop tidak ada layanan Express (aturan owner) */
          if (note) { if (rapat) { bawah.push({ t: note, tEn: noteEn }); sel.sup = bawah.length; } else { sel.nt = note; sel.ntEn = noteEn; } }
          baris.push({ k: i % 2 ? 'dz-z' : '', c: [{ dp: 'no', v: String(++no) }, sel, ...kelas.map(k => { const v = hargaSel((r.h || {})[k]); return { v, rp: true, a: 'r' }; })] });
        });
        const kolom = [{ h: 'No', w: 34, a: 'c' }, { h: pasang ? 'Rute' : 'Destinasi', hEn: pasang ? 'Route' : 'Destination', w: 674 - 34 - hg * n, a: 'l' }, ...kelas.map(k => ({ h: k.toUpperCase(), w: hg, a: 'r' }))];
        const info = [judul, 'per ritase', ...(gi === 0 ? semua.map(x => x.i1) : [])].join(' · '), infoEn = [judul, 'per trip', ...(gi === 0 ? semua.map(x => x.e1) : [])].join(' · ');
        const dz = satu ? { l: 'Origin', lEn: 'Origin', v: g[0].asal, vEn: g[0].asal } : pasang ? { l: 'Rute', lEn: 'Route', v: 'Origin → destinasi', vEn: 'Origin → destination' } : { l: 'Rute', lEn: 'Route', v: 'Destinasi', vEn: 'Destination' };
        /* objek, bukan array di dalam array: Firestore menolaknya sehingga quotation gagal terbit */
        blok.push({ jenis: 'tabel', dp: true, dz: { ...dz, i: info, iEn: infoEn }, headSendiri: true, alir: true, kelas: `dz dz-n${n}${rapat ? ' dz-rapat' : ''}`, cap: judul, kolom, baris });
        if (bawah.length || rute.length) blok.push({ jenis: 'dzn', baris: bawah, rute });
      });
    });
    return { blok, catatan: [] };   /* satuan sudah ada di judul tiap tabel */
  },
  tnc(st) { const sk = skTipeMaster('distribusi_kecil'), md = this.aktif(st).some(b => (st.bodies[b.key].rows || []).some(r => dropTitik(r).length)); return [...this.aktif(st).filter(b => !b.salinan).map(b => ({ judul: `Syarat dan ketentuan tipe ${b.nama}`, items: satuDua(sk[b.key]) })), ...(md ? [{ judul: 'Syarat dan ketentuan multi drop', items: [{ ...skMultiDrop(st.dropTarif, true), stlh: /^(pembatalan|batal)/i }] }] : [])].filter(g => g.items.length); },
  /* butir pembatalan/inap/waktu tunggu hanya menyebut unit yang dikutip; "ditandai di tabel" hanya bila ada tandanya (owner 25 Des 2026) */
  saringSk(st) {
    if (!st || !st.bodies) return null;
    const rows = [], U = new Set();
    this.aktif(st).forEach(b => (st.bodies[b.key].rows || []).forEach(r => b.kelas.filter(k => kelasOn(st, k) && num((r.h || {})[k]) > 0).forEach(k => { U.add(k.toUpperCase()); rows.push(r); })));
    if (!U.size) return null;
    const pilih = daftar => daftar.filter(k => U.has(k.toUpperCase())), kecil = pilih(['CDE', 'CDE Long', 'CDD', 'CDD Long', 'Blind Van']), besar = pilih(['Fuso', 'Tronton']);
    const gabung = (a, dan) => a.length < 3 ? a.join(` ${dan} `) : `${a.slice(0, -1).join(', ')}, ${dan} ${a[a.length - 1]}`;
    const tanda = rows.some(r => r.tkbm === 'Termasuk' || r.asuransi === 'Termasuk' || /tkbm/i.test(r.ket || ''));
    const dua = (teks, re, isi, sambung) => teks.replace(re, (m, a, b) => { const p = [[a, kecil], [b, besar]].filter(x => x[1].length); return p.length ? p.map(isi).join(sambung) : m; });
    return teks => {
      let x = dua(teks, /(Rp[\d.]+(?: per 24 jam)?) untuk kendaraan jenis CDE, CDD, dan Blind Van, serta (Rp[\d.]+(?: per 24 jam)?) untuk kendaraan jenis Fuso dan Tronton/, ([v, u]) => `${v} untuk kendaraan jenis ${gabung(u, 'dan')}`, ', serta ');
      x = dua(x, /(Rp[\d,]+(?: per 24 hours)?) for CDE, CDD, and Blind Van vehicles, and (Rp[\d,]+(?: per 24 hours)?) for Fuso and Tronton vehicles/, ([v, u]) => `${v} for ${gabung(u, 'and')} vehicles`, ', and ');
      return tanda ? x : x.replace(', kecuali yang ditandai di tabel', '').replace(', unless marked in the table', '');
    };
  },
  cek(st) {
    const sk = skTipeMaster('distribusi_kecil'), g = [], a = this.aktif(st);
    if (!a.length) g.push('Centang minimal satu tipe body.');
    if (a.length && !this.baris(st).length) g.push('Isi minimal satu tarif rute.');
    return { galat: g, peringatan: [] };
  }
};
LINI.distribusi_kecil = { key: 'distribusi_kecil', mesin: 'trucking', liniKey: 'distribusi_kecil', tarifMinimum: true, nama: 'Trucking Distribusi', judul: 'Penawaran Tarif Trucking Distribusi',
  ket: 'Satu modul untuk semua tipe body (box dry, box reefer, bak, lost bak, wing box, three way, towing). S&K umum dari template lini; S&K khusus tipe body (Master Rate) opsional.',
};


/* ============================ GAMBAR (foto galeri): diperkecil di perangkat sebelum disimpan ============================ */
function perkecil(file, maks = 1400, mutu = 0.8) {
  return new Promise((ok, gagal) => {
    if (!/^image\//.test(file.type)) return gagal(new Error('Bukan file gambar.'));
    const r = new FileReader(); r.onerror = () => gagal(new Error('Gagal membaca file.'));
    r.onload = () => { const img = new Image(); img.onerror = () => gagal(new Error('Gambar tidak bisa dibuka.')); img.onload = () => { const s = Math.min(1, maks / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', mutu)); }; img.src = r.result; };
    r.readAsDataURL(file);
  });
}
const htmlGaleri = (arr, path, label, judul) => `<div class="fl-galeri">${(arr || []).map((f, i) => `<figure><img src="${esc(f.src)}" alt="" loading="lazy"><figcaption>${judul ? inpTeks(`${path}.${i}.judul`, f.judul, 'Judul foto') : ''}${inpTeks(`${path}.${i}.ket`, f.ket, 'Keterangan foto')}</figcaption>${bisaEdit() ? `<button type="button" class="fl-x" data-fla="foto-hapus" data-flx="${path}.${i}" aria-label="Hapus foto" title="Hapus foto">×</button>` : ''}</figure>`).join('')}</div>
  ${bisaEdit() ? `<label class="fl-unggah"><input type="file" accept="image/*" multiple data-flfoto="${path}"${judul ? ' data-flj="1"' : ''}> + ${esc(label)}</label>` : ''}<div class="fl-mut">${(arr || []).length ? (arr.length + ' foto. Foto diperkecil otomatis sebelum disimpan.') : 'Belum ada foto.'}</div>`;
/* profil fasilitas dari Master Rate > Lokasi (opsional, untuk mengisi spesifikasi dan galeri) */
function profilUntuk(jenisList) { const r = (window.__islMR && window.__islMR.ref) || {}; return (r.profil || []).filter(p => jenisList.includes(p.jenis)); }
const FAS_LABEL = { office: 'Office', toilet: 'Toilet / kamar mandi', listrik: 'Listrik (kapasitas daya)', sumberAir: 'Air bersih', pagar: 'Pagar keliling', cctv: 'CCTV', security: 'Security 24 jam', parkirTruk: 'Parkir truk', ruangDriver: 'Ruang driver', musholla: 'Musholla', penerangan: 'Penerangan lampu area', genset: 'Genset (cadangan listrik)', apar: 'Pemadam kebakaran (sprinkler / APAR)', dockLeveler: 'Loading dock (jumlah dan spesifikasi)', jembatanTimbang: 'Timbangan truk', wifi: 'Wi-Fi' };
function terapkanProfil(st, p, citraKe) {
  if (!p) return;
  st.spek.nama = p.namaTampil || p.nama || st.spek.nama; st.spek.alamat = p.alamat || st.spek.alamat; st.spek.kota = p.kawasan || st.spek.kota;
  if (ada(p.luasBangunanM2) || ada(p.luasLahanM2)) st.spek.luas = p.luasBangunanM2 || p.luasLahanM2;
  if (p.maps !== undefined && 'maps' in st.spek) st.spek.maps = p.maps || st.spek.maps;
  Object.entries(p.fasilitas || {}).forEach(([k, v]) => { if (!v) return; const lab = FAS_LABEL[k] || k; let f = st.fasilitas.find(x => normT(x.nama) === normT(lab) || normT(x.nama).startsWith(normT(lab).split(' ')[0])); if (!f) st.fasilitas.push(f = { nama: lab, ada: false, detail: '' }); f.ada = true; });
  const fotos = (p.fotos || []).filter(f => f && (f.url || f.src));
  fotos.filter(f => f.kategori !== 'citra').slice(0, 9).forEach(f => { if (!st.foto.some(x => x.src === (f.url || f.src))) st.foto.push({ src: f.url || f.src, ket: f.keterangan || f.ket || '' }); });
  if (citraKe) fotos.filter(f => f.kategori === 'citra').slice(0, 3).forEach(f => { if (!st[citraKe].some(x => x.src === (f.url || f.src))) st[citraKe].push({ src: f.url || f.src, ket: 'Citra satelit' }); });
}
/* baris tarif bersama untuk gudang dan open yard */
function htmlBarisTarif(st, liniKey, satuanOpsi, periodeOpsi, saring = () => true) {
  const int = lihatInt();
  /* kartu dikelompokkan per grup tabel (sama dengan desain A di pratinjau); grup bisa diganti lewat pilihan Kelompok */
  const kartu = (r, i) => { const m = num(r.modal), j = jualBaris(st, r, liniKey), mg = margin(j, m), rendah = mg !== null && mg < targetLini(liniKey);
    return `<div class="fl-item ${r.on ? 'is-on' : ''}"><div class="fl-item__h"><label class="fl-item__cek"><input type="checkbox" data-fla="row-on" data-flx="${i}" ${r.on ? 'checked' : ''} aria-label="Masuk penawaran"></label>${inpTeks(`rows.${i}.u`, r.u, 'Uraian layanan', 'class="fl-u"')}${bisaEdit() ? `<button type="button" class="fl-x" data-fla="row-hapus" data-flx="${i}" aria-label="Hapus baris" title="Hapus baris">×</button>` : ''}</div>
      <div class="fl-grid2"><label class="fl-f"><span>Satuan</span>${inpTeks(`rows.${i}.s`, r.s, 'per pallet', `list="fl-dl-sat-${liniKey}"`)}</label><label class="fl-f"><span>Periode</span>${pilihan(`rows.${i}.p`, periodeOpsi, r.p)}</label><label class="fl-f"><span>Kelompok di tabel</span>${pilihan(`rows.${i}.grup`, st.grupOpsi || ['Sewa', 'Handling', 'Layanan tambahan'], r.grup || 'Layanan tambahan')}</label></div>
      <div class="fl-harga ${int ? '' : 'fl-harga--satu'}">${int ? `<label class="fl-kotak"><small>Modal (internal)</small>${inpAngka(`rows.${i}.modal`, r.modal, '0')}</label>` : ''}<label class="fl-kotak"><small>Harga jual</small>${inpAngka(`rows.${i}.jual`, j, '0')}</label></div>
      ${int ? `<div data-flo ${mg === null ? 'hidden' : ''} class="fl-int ${rendah ? 'is-rendah' : ''}">Margin ${fmtPct(mg)} dari modal${rendah ? ' (di bawah target lini)' : ''}</div>` : rekomendasiHtml(m, liniKey, r.u)}</div>`; };
  const grupList = [...new Set([...(st.grupOpsi || []), ...(st.rows || []).map(r => r.grup || 'Layanan tambahan')])];
  return grupList.map(g => { const ids = (st.rows || []).map((r, i) => [r, i]).filter(([r, i]) => saring(i) && (r.grup || 'Layanan tambahan') === g); if (!ids.length) return ''; return `<div class="fl-bagian fl-bagian--h"><span>${esc(g)}</span></div>` + ids.map(([r, i]) => kartu(r, i)).join(''); }).join('') + datalist(`fl-dl-sat-${liniKey}`, satuanOpsi);
}
const jualBaris = (st, r, liniKey, nama) => { if (ada(num(r.jual))) return num(r.jual); return rekomendasiJual(num(r.modal), liniKey, nama || r.u); };
const htmlFasilitas = st => `<div class="fl-fas">${st.fasilitas.map((f, i) => `<div class="fl-fas__i ${f.ada ? 'is-on' : ''}"><label><input type="checkbox" data-fla="fas" data-flx="${i}" ${f.ada ? 'checked' : ''}> ${esc(f.nama)}</label>${f.ada ? inpTeks(`fasilitas.${i}.detail`, f.detail, 'Detail, mis. kapasitas atau jumlah') : ''}</div>`).join('')}</div>
  ${bisaEdit() ? `<div class="fl-baris-tombol"><input data-flfas-baru placeholder="Fasilitas lain" autocomplete="off" style="flex:1;min-width:0"><button type="button" class="mr-btn mr-btn--kecil" data-fla="fas-tambah">+ Tambah fasilitas</button></div>` : ''}`;
function aksiBersama(a, x, st, root) {
  if (a === 'row-on') { st.rows[+x].on = !st.rows[+x].on; return true; }
  if (a === 'row-hapus') { st.rows.splice(+x, 1); return true; }
  if (a === 'row-tambah') { st.rows.push({ id: uidF('r'), u: '', s: 'per bulan', p: 'bulanan', modal: null, mk: null, jual: null, on: true, grup: 'Layanan tambahan' }); return true; }
  if (a === 'fas') { st.fasilitas[+x].ada = !st.fasilitas[+x].ada; return true; }
  if (a === 'fas-tambah') { const inp = root.querySelector('[data-flfas-baru]'), n = inp ? inp.value.trim() : ''; if (!n) { toast('Isi nama fasilitas dulu.', 'bahaya'); return false; } st.fasilitas.push({ nama: n, ada: true, detail: '' }); return true; }
  if (a === 'foto-hapus') { const ks = String(x).split('.'), i = +ks.pop(); getPath(st, ks.join('.')).splice(i, 1); return true; }
  return false;
}
const ubahBaris = (path, st) => { const m = /^rows\.(\d+)\.(modal|mk)$/.exec(path); if (m) st.rows[+m[1]].jual = null; if (path === 'mk') st.rows.forEach(r => { r.mk = null; r.jual = null; }); };
/* desain A (bertingkat): nama grup digabung (rowspan) di kolom pertama; layanan pertama tebal, sisanya sub-baris */
const tabelTarifBertingkat = (st, grupUrut, liniKey) => {
  const rows = st.rows.filter(r => r.on && (jualBaris(st, r, liniKey) > 0 || String(r.teks || '').trim()));
  const grup = [...new Set([...grupUrut, ...rows.map(r => r.grup || 'Layanan tambahan')])].filter(g => rows.some(r => (r.grup || 'Layanan tambahan') === g));
  const baris = [];
  grup.forEach(g => {
    const its = rows.filter(r => (r.grup || 'Layanan tambahan') === g);
    its.forEach((r, k) => baris.push({ c: [k === 0 ? { v: g, rs: its.length, b: true } : null, k === 0 ? { v: r.u || '—', b: true } : (r.u || '—'), r.s || '—', r.p || '—', hargaSel(jualBaris(st, r, liniKey))] }));
  });
  return { jenis: 'tabel', cap: 'RINCIAN TARIF', kolom: [{ h: 'Grup', w: 22, a: 'l' }, { h: 'Layanan', w: 34, a: 'l' }, { h: 'Satuan', w: 16, a: 'l' }, { h: 'Periode', w: 10, a: 'l' }, { h: 'Harga jual (Rp)', w: 18, a: 'r' }], baris };
};
const tabelTarifDok = (st, grupUrut, liniKey) => {
  const rows = st.rows.filter(r => r.on && (jualBaris(st, r, liniKey) > 0 || String(r.teks || '').trim())); let no = 0; const baris = [];
  const grup = [...new Set([...grupUrut, ...rows.map(r => r.grup || 'Layanan tambahan')])].filter(g => rows.some(r => (r.grup || 'Layanan tambahan') === g));
  grup.forEach(g => { baris.push({ g }); rows.filter(r => (r.grup || 'Layanan tambahan') === g).forEach(r => baris.push({ c: [String(++no), r.u || '—', r.s || '—', r.p || '—', hargaSel(jualBaris(st, r, liniKey))] })); });
  return { jenis: 'tabel', cap: 'RINCIAN TARIF', kolom: [{ h: 'No', w: 6, a: 'c' }, { h: 'Layanan', w: 44, a: 'l' }, { h: 'Satuan', w: 18, a: 'l' }, { h: 'Periode', w: 13, a: 'l' }, { h: 'Harga (Rp)', w: 19, a: 'r' }], baris };
};
const barisTarif = (st, liniKey) => st.rows.filter(r => r.on && jualBaris(st, r, liniKey) > 0).map(r => ({ item: r.u, satuan: [r.s, r.p && r.p !== 'sekali' ? r.p : ''].filter(Boolean).join(' · '), jual: jualBaris(st, r, liniKey), modal: num(r.modal), bagian: r.grup || 'Layanan tambahan', liniKey }));

/* ============================ MESIN 5: GUDANG (satu template Cold atau Dry; desain baris kartu, 20 Des 2026) ============================ */
/* kesepakatan: docs/kesepakatan/serah-terima-gudang-quotation.md. Satu tarif storage per varian, ditagih dari nilai aktual tertinggi (pallet, ton, CBM). */
const G_SUHU = { cool: '15 – 20 °C', chill: '0 – 4 °C', frozen: '−18 s.d. −25 °C' };
const G_UN = { label: 'per pcs', pack: 'per paket', pick: 'per order', kit: 'per set', h20: 'per container 20 ft', h40: 'per container 40 ft' };
const G_NT = { rack: 'Pallet di rak', floor: 'Disusun di lantai', hIn: 'Bongkar dan penataan', hOut: 'Pengambilan dan pemuatan', hGab: 'Bongkar, penataan, pengambilan, dan pemuatan', h20: 'Satu kegiatan: in atau out, tarif sama', h40: 'Satu kegiatan: in atau out, tarif sama',
  label: 'Termasuk stiker', wrap: 'Stretch film', pack: 'Dus, bubble wrap, dan lakban', pick: 'Pengambilan dan pengemasan pesanan', kit: 'Penggabungan beberapa item' };
const G_NM = { cool: 'Cool room', chill: 'Chill room', frozen: 'Frozen', room: 'Sewa 1 room Frozen', rack: 'Racking', floor: 'Floor stack', hIn: 'Handling in', hOut: 'Handling out', hGab: 'Handling in & out', h20: 'Handling container 20 ft', h40: 'Handling container 40 ft', label: 'Labeling', wrap: 'Wrapping', pack: 'Packaging', pick: 'Pick & pack', kit: 'Kitting / bundling' };
const awalG = () => ({ ver: 2, tipe: 'cold', cool: false, room: true, bundel: true, rmin: '3 bulan', dep: false, dm: 'min', depNom: null, pecah: false, kont: false, kecil: false, hsat: 'pallet', cash: false, top: 14, denda: true, dendaPct: 2,
  konsep: '', kunci: '', masa: '', masaTipe: 'min', luas: '', spek: { nama: '', alamat: '', kota: '' }, lembur: 350000, suhu: { ...G_SUHU }, un: {}, per: {}, min: {}, cat: {},
  t: { cool: null, chill: null, frozen: null, room: null, rack: null, floor: null, hGab: null, hIn: null, hOut: null, label: null, wrap: null, pack: null, pick: null, kit: null }, foto: [] });
/* draf lama (struktur varian) diganti struktur baru; spesifikasi dan foto dipertahankan */
/* baris tambahan buatan user per blok; varian Cold dan Dry disimpan terpisah supaya tidak tercampur saat tipe diganti */
const G_X = { cold: 'Storage', dry: 'Storage', hand: 'Handling', va: 'Value added' };
const gX = (st, k) => { const x = st.x = st.x || {}; return x[k] = Array.isArray(x[k]) ? x[k] : []; };
/* kartu baris tambahan (dipakai Gudang dan PLB): kol = [[label, kunci, jenis]]; jenis 'n' angka, array = pilihan, selain itu teks */
const htmlTambahan = (st, k, kol, tombol) => gX(st, k).map((b, i) => `<div class="fl-item is-on"><div class="fl-item__h"><b class="fl-u" style="flex:1">Baris tambahan</b>${bisaEdit() ? `<button type="button" class="fl-x" data-fla="g-hapus" data-flx="${k}|${i}" aria-label="Hapus baris" title="Hapus baris">×</button>` : ''}</div>
  <div class="fl-grid2">${kol.map(([nama, f, j]) => { const q = `x.${k}.${i}.${f}`; return `<label class="fl-f"><span>${esc(nama)}</span>${j === 'n' ? inpAngka(q, b[f], '0') : Array.isArray(j) ? pilihan(q, j, b[f]) : inpTeks(q, b[f])}</label>`; }).join('')}</div></div>`).join('') + (bisaEdit() ? `<div><button type="button" class="fl-tambah fl-tambah--kecil" data-fla="g-tambah" data-flx="${k}">${tombol}</button></div>` : '');
const cekTambahan = xb => { const nama = b => String(b.n || '').trim(), tf = b => num(b.t) > 0 || num(b.t2) > 0; return { tanpaNama: xb.some(b => tf(b) && !nama(b)), tanpaTarif: xb.some(b => nama(b) && !tf(b)) }; };
/* catatan dan satuan baris bawaan bisa diubah (st.nt, st.un per kunci tarif); belum diubah = teks baku, dikosongkan = tidak tampil */
const ntB = (st, k, baku) => String((st.nt || {})[k] ?? baku ?? '').trim(), unB = (st, k, baku) => String((st.un || {})[k] || baku || '').trim();
/* baris bawaan bisa diganti nama dan dihapus (permintaan pemilik 22 Des 2026): nama di st.nm, tarif baris terhapus disimpan di st.hps supaya bisa dikembalikan */
const nmB = (st, k, baku) => String((st.nm || {})[k] ?? '').trim() || baku, hpsB = (st, k) => !!(st.hps || {})[k];
const htmlNmB = (st, ks, baku) => { st.nm = st.nm || {}; return `<div class="fl-item__h">${inpTeks(`nm.${ks[0]}`, st.nm[ks[0]] ?? baku, 'Nama layanan', 'class="fl-u" aria-label="Nama layanan"')}${bisaEdit() ? `<button type="button" class="fl-x" data-fla="b-hapus" data-flx="${ks.join(',')}" aria-label="Hapus layanan" title="Hapus layanan">×</button>` : ''}</div>`; };
const chipPulih = (aksi, isi) => isi.length && bisaEdit() ? `<div class="fl-off"><span class="fl-mut">Layanan dihapus:</span>${isi.map(([x, n]) => `<button type="button" class="fl-chipbtn" data-fla="${aksi}" data-flx="${esc(x)}" title="Kembalikan layanan">↺ <span>${esc(n)}</span></button>`).join('')}</div>` : '';
const aksiB = (a, x, st) => {
  if (a === 'b-hapus') { const ks = String(x).split(','); (st.hps = st.hps || {})[ks[0]] = Object.fromEntries(ks.map(k => [k, st.t[k] ?? null])); ks.forEach(k => { st.t[k] = null; }); return true; }
  if (a === 'b-pulih') { Object.assign(st.t, (st.hps || {})[x] || {}); if (st.hps) delete st.hps[x]; return true; }
  return false;
};
const htmlNtUn = (st, isi) => { const beda = isi.some(([j, k]) => (st[j] || {})[k] !== undefined); st.nt = st.nt || {}; st.un = st.un || {};
  return `<details class="fl-ntun" ${beda ? 'open' : ''}><summary>Ubah ${isi.every(x => x[0] === 'nt') ? 'catatan' : 'catatan dan satuan'}</summary><div class="fl-grid2">${isi.map(([j, k, nama, baku]) => `<label class="fl-f"><span>${esc(nama)}</span>${inpTeks(`${j}.${k}`, st[j][k] ?? baku)}</label>`).join('')}</div></details>`; };
/* desain B (keputusan pemilik 22 Des 2026): catatan di bawah nama pindah ke kolom Catatan; tabel tanpa catatan tetap tanpa kolom itu */
/* sel nama ber-`suhu` (varian cold): suhu tetap di bawah nama, catatan (sat2) tetap ke kolom Catatan (permintaan pemilik 22 Des) */
const kolCatatan = (kolom, baris, w) => !baris.some(x => x.c[0].sat2 || (!x.c[0].suhu && x.c[0].sat)) ? { kolom, baris } : { ct: true,
  kolom: [{ ...kolom[0], w: w[0] }, { h: 'Catatan', w: w[1], a: 'l' }, ...kolom.slice(1).map((k, i) => ({ ...k, w: w[i + 2] }))],
  baris: baris.map(x => { const { sat, sat2, suhu, ...nm } = x.c[0], a = suhu ? '' : sat; if (suhu && sat) nm.sat = sat; return { ...x, c: [nm, { v: a || sat2 || '', kls: 'ct-b', ...(a && sat2 ? { sat2 } : {}) }, ...x.c.slice(1)] }; }) };
/* yang tercetak hanya angka/rentang suhu agar baris ringkas (permintaan pemilik 22 Des); teks tanpa angka suhu tetap utuh */
const G_ANGKA = '[−–-]?\\s?\\d+(?:[.,]\\d+)?', G_DERAJAT = '(?:\\s?°\\s?C)', G_RE = new RegExp(`${G_ANGKA}${G_DERAJAT}?\\s*(?:s\\.?\\s?d\\.?|sampai|hingga|to|–|—|-)\\s*${G_ANGKA}${G_DERAJAT}?|${G_ANGKA}${G_DERAJAT}`, 'i');
const gSuhuRingkas = v => { const s = String(v || '').trim(), m = G_RE.exec(s); return m ? m[0].trim() : s; };
/* periode tarif storage: isian bebas (hari, minggu, bulan, tahun, atau ketikan); nilai lama Harian/Mingguan/Bulanan dinormalkan */
const G_PNORM = { Harian: 'hari', Mingguan: 'minggu', Bulanan: 'bulan', Tahunan: 'tahun' };
const gPerT = v => G_PNORM[v] || String(v || '').trim().replace(/^per\s+/i, '');
/* satuan tersimpan untuk dipilih lagi. shortcut: per perangkat (localStorage), pindah ke pengaturan akun bila diminta */
const G_SATUAN = ['pallet', 'ton', 'CBM', 'revenue ton', 'pcs', 'karton', 'box', 'bag', 'koli', 'roll'];
const gSatSimpan = j => { try { return JSON.parse(localStorage.getItem('isl-gudang-' + j)) || []; } catch (e) { return []; } };
if (typeof document !== 'undefined') document.addEventListener('change', e => { const j = e.target.dataset && e.target.dataset.flsat, v = j && e.target.value.trim(); if (!v || G_SATUAN.includes(v)) return; try { localStorage.setItem('isl-gudang-' + j, JSON.stringify([...new Set([v, ...gSatSimpan(j)])].slice(0, 30))); } catch (er) { } });
const gXkunci = st => [gCold(st) ? 'cold' : 'dry', 'hand', 'va'], gXisi = (st, k) => gX(st, k).filter(b => String(b.n || '').trim() && num(b.t) > 0);
/* draf lama: isian lama dipetakan sekali ke isian baru */
const pastikanG = st => {
  if (st.ver !== 2) { const lama = { spek: st.spek, foto: st.foto || [] }; Object.keys(st).forEach(k => delete st[k]); Object.assign(st, awalG()); st.spek = { ...st.spek, nama: (lama.spek || {}).nama || '', alamat: (lama.spek || {}).alamat || '', kota: (lama.spek || {}).kota || '' }; st.foto = lama.foto; return st; }
  if (st.min) return st;
  st.dendaPct = st.dendaPct ?? 2; st.min = {}; st.cat = st.tipe !== 'dry' ? { ...(st.nt || {}) } : {}; st.un = st.un || {}; st.per = st.per || {};
  st.hsat = st.hand === 'rton' ? 'revenue ton' : 'pallet'; if (st.wsat) st.un.wrap = st.wsat; if (st.minon === false) st.rmin = '';
  st.luas = num(st.rp) && num(st.rl) ? `${fmt(num(st.rp) * num(st.rl))} m²${num(st.rpal) ? ` · ±${fmt(num(st.rpal))} pallet` : ''}` : ''; st.masaTipe = 'tetap'; st.konsep = ''; st.kunci = '';
  return st;
};
const gCold = st => st.tipe !== 'dry', gRoom = st => !!st.room;
const gBulanMin = st => parseInt(st.rmin, 10) || 0;
const gRp = n => 'Rp ' + angkaDok(n);
/* deposit: default = tarif room x minimum masa (1 bulan bila tanpa minimum); bisa 1 atau 2 bulan, atau nominal bebas */
const gDepBulan = st => st.dm === '1' || st.dm === '2' ? +st.dm : gBulanMin(st) || 1;
const gDep = st => !(gRoom(st) && st.dep) ? 0 : st.dm === 'bebas' ? num(st.depNom) : gDepBulan(st) * num(st.t.room);
const gSkDep = st => { const d = gDep(st); if (!(d > 0)) return [];
  const v = `${gDepBulan(st)} bulan × ${gRp(num(st.t.room))} = ${gRp(d)}`, isi = st.dm === 'bebas' ? `sebesar ${gRp(d)} sesuai kesepakatan kontrak` : st.dm === '1' || st.dm === '2' ? `sebesar ${st.dm} bulan sewa (${v})` : `sebesar nilai minimum masa sewa (${v})`;
  return [`Deposit sewa ${gCold(st) ? '1 room' : 'gudang'} ${isi}, dibayar sebelum penyimpanan dimulai dan dikembalikan di akhir masa sewa setelah dikurangi kewajiban yang belum diselesaikan. Apabila masa sewa minimum tidak tercapai, deposit hangus.`]; };
const gAlamat = st => [st.spek.alamat, st.spek.kota].map(x => String(x || '').trim()).filter(Boolean).join(', ');
const gUnit = (st, k) => String((st.un || {})[k] || '').trim() || (k === 'room' ? (gCold(st) ? 'per room' : 'per blok') : k === 'label' ? 'pcs' : k === 'wrap' ? 'pallet' : 'pallet');
const gPer1 = (u) => /^per /i.test(u) ? u : 'per ' + u;
const gSewa = u => /^(per )?(room|blok|gudang)\b/i.test(u);
const gNama = (st, k) => k !== 'room' ? nmB(st, k, G_NM[k]) : gCold(st) ? nmB(st, k, G_NM.room) : String(st.blok || '').trim() ? `Sewa ${st.blok.trim()}` : nmB(st, k, 'Sewa Gudang');
const gKunciSto = st => gCold(st) ? [...(st.cool ? ['cool'] : []), 'chill', 'frozen'] : ['rack', 'floor'];
const gLv = { cool: 1, chill: 2, frozen: 3, room: 3, rack: 1, floor: 2 };
/* semua baris storage bertarif: varian bawaan, baris tambahan, lalu sewa room/blok */
const gSto = st => {
  const cold = gCold(st), o = [], min = (m, u) => { const v = String(m || '').trim(); if (!v) return ''; return /^\d+$/.test(v) ? `Minimum ${v} ${gSewa(u) ? 'bulan' : u.replace(/^per /i, '')}` : `Minimum ${v}`; };
  const baris = (k, ket, per, m, cat, t) => { const u = gUnit(st, k); return { k, nm: gNama(st, k), ket, un: u, per: gPerT(per) || (k === 'frozen' || k === 'room' ? 'bulan' : 'hari'), min: min(m, u), cat: String(cat || '').trim(), t: num(t), lv: gLv[k] || 2, sewa: gSewa(u) }; };
  gKunciSto(st).filter(k => !hpsB(st, k) && num(st.t[k]) > 0).forEach(k => o.push(baris(k, cold ? gSuhuRingkas((st.suhu || {})[k] ?? G_SUHU[k]) : ntB(st, k, G_NT[k]), st.per[k], st.min[k], st.cat[k], st.t[k])));
  gXisi(st, cold ? 'cold' : 'dry').forEach(b => { const u = String(b.u || '').trim() || 'pallet'; o.push({ k: 'x', nm: b.n.trim(), ket: cold ? gSuhuRingkas(b.k) : String(b.k || '').trim(), un: u, per: gPerT(b.p) || 'hari', min: min(b.m, u), cat: String(b.c || '').trim(), t: num(b.t), lv: 2, sewa: gSewa(u) }); });
  if (gRoom(st) && num(st.t.room) > 0) o.push({ ...baris('room', String(st.luas || '').trim(), st.per.room, st.rmin, st.cat.room, st.t.room), ...(cold ? {} : { lv: 3 }), bundel: !!st.bundel });
  return o;
};
/* baris handling dan value added bertarif */
const gLay = st => {
  const o = [], p = (nm, ket, un, t, bag) => { if (num(t) > 0) o.push({ nm, ket, un, t: num(t), bag }); }, H = 'Handling', V = 'Value added';
  const b = (k, un, bag) => p(gNama(st, k), ntB(st, k, G_NT[k]), un, st.t[k], bag);
  (st.pecah ? ['hIn', 'hOut'] : ['hGab']).forEach(k => b(k, gPer1(String((st.un || {})[k] || st.hsat || 'pallet')), H));
  if (st.kont) ['h20', 'h40'].forEach(k => b(k, unB(st, k, G_UN[k]), H));
  gXisi(st, 'hand').forEach(x => p(x.n.trim(), String(x.k || '').trim(), x.u || '—', x.t, H));
  b('label', gPer1(gUnit(st, 'label')), V); b('wrap', gPer1(gUnit(st, 'wrap')), V);
  if (st.kecil) ['pack', 'pick', 'kit'].forEach(k => b(k, unB(st, k, G_UN[k]), V));
  gXisi(st, 'va').forEach(x => p(x.n.trim(), String(x.k || '').trim(), x.u || '—', x.t, V));
  return o;
};
const G_BANK = 'melalui transfer ke Bank Mandiri, Account No. 120-001117384-1, a.n PT Indo Sukses Logistik.';
/* S&K dinamis (kanvas Gudang, 26 Des 2026): operasional dulu, pembayaran terakhir; butir tak berlaku dibuang. English di DOK_EN_POLA. */
const gSk = st => {
  const cold = gCold(st), sto = gSto(st), satuan = sto.some(r => !r.sewa), sewa = sto.some(r => r.sewa);
  const akhiri = sewa || /dedicated/i.test(st.konsep || '') || (String(st.masa || '').trim() && st.masaTipe === 'min');
  const jam = `Jam operasional gudang Senin – Jumat 08:00 – 17:00 dan Sabtu 08:00 – 12:00. Bongkar muat di luar jam tersebut dikenakan biaya lembur ${gRp(num(st.lembur))} per jam.`;
  const larang = 'Barang terlarang (ilegal, peledak, makhluk hidup, mencemari atau merusak) tidak diterima. ' + (cold ? 'Barang berbahaya (DG) hanya diterima dengan persetujuan tertulis PT Indo Sukses Logistik sebelum dikirim, dengan melampirkan MSDS/SDS, spesifikasi barang, dan syarat suhu penyimpanan.' : 'Barang berbahaya (DG) wajib dikonfirmasi sebelum masuk dengan melampirkan MSDS/SDS dan spesifikasi barang.');
  const terima = 'Customer menyerahkan packing list dan nilai barang sebelum barang masuk. Barang diterima berdasarkan jumlah dan kondisi kemasan luar; PT Indo Sukses Logistik berhak memeriksa dan menolak barang yang tidak sesuai.';
  const suhu = 'Suhu ruang dijaga sesuai rentang tertera dan barang diserahkan pada suhu yang sesuai. Gangguan di luar kendali (listrik PLN, keadaan kahar) diinformasikan segera.';
  const keluar = 'Barang dikeluarkan atas permintaan tertulis PIC customer terdaftar paling lambat H-1. Kunjungan gudang diberitahukan sebelumnya, didampingi petugas, dan mengikuti aturan K3. Stock opname dilakukan bersama secara berkala.';
  const asuransi = 'Asuransi barang ditanggung customer. Tanggung jawab PT Indo Sukses Logistik terbatas pada kelalaian yang terbukti, maksimal 3 bulan biaya sewa, di luar keadaan kahar, susut alami, kedaluwarsa, dan cacat bawaan. Klaim diajukan tertulis paling lambat 3 x 24 jam sejak barang dikeluarkan.';
  const hitung = 'Khusus sewa per satuan (pallet, ton, revenue ton, atau CBM), biaya storage dihitung dari angka terbesar barang yang tersimpan menurut satuan tersebut, dikalikan tarif sesuai periode tarif.';
  const ruang = cold ? 'Sewa 1 room dikenakan tarif penuh per periode sewa berapa pun isinya; luas, kapasitas dan minimum sewa sesuai yang tertera pada tarif.' : 'Sewa gudang atau blok dikenakan tarif penuh per periode sewa berapa pun isinya; luas, kapasitas, dan minimum sewa sesuai yang tertera pada tarif.';
  const akhir = `Khusus sewa ${cold ? 'ruangan' : 'gudang atau blok'}, dedicated area, atau sewa dengan minimum masa sewa: pengakhiran sewa diberitahukan tertulis 30 hari sebelumnya dan minimum masa sewa tetap ditagihkan. Ruang yang disewa tidak boleh dialihkan ke pihak lain tanpa persetujuan tertulis.`;
  const ppn = 'Tarif belum termasuk PPN dan pajak yang timbul. Perubahan tarif diberitahukan secara tertulis 30 hari sebelum berlaku.';
  const denda = st.denda !== false && num(st.dendaPct) > 0 ? ` Keterlambatan dikenakan denda ${String(num(st.dendaPct)).replace('.', ',')}% per bulan dari nilai invoice; tunggakan lebih dari 60 hari memberi hak menahan barang sampai lunas.` : '';
  const bayar = st.cash ? `Pembayaran cash ${G_BANK} Barang dapat dikeluarkan bertahap, namun seluruh tagihan wajib lunas sebelum barang terakhir dikeluarkan.` : `Pembayaran TOP ${Math.round(num(st.top)) || 30} hari setelah invoice diterima, ${G_BANK}${denda}`;
  return [jam, larang, terima, ...(cold ? [suhu, keluar, asuransi] : [keluar, asuransi]), satuan ? hitung : '', sewa ? ruang : '', ...gSkDep(st), akhiri ? akhir : '', ppn, bayar].filter(Boolean);
};
const gFotoAda = st => (st.foto || []).filter(f => f && f.src).slice(0, 6);
MESIN.gudang = {
  awal() { return awalG(); },
  liniKey(st) { return gCold(pastikanG(st)) ? 'warehouse_frozen' : 'warehouse_dry'; },
  html(st) {
    pastikanG(st); const ed = bisaEdit(), cold = gCold(st), sp = st.spek, dis = ed ? '' : 'disabled', kt = st.ketik = st.ketik || {};
    const chip = (a, x, aktif, teks) => `<button type="button" class="fl-chipbtn" data-fla="${a}" data-flx="${esc(x)}" aria-pressed="${aktif ? 'true' : 'false'}" ${dis}>${esc(teks)}</button>`;
    const baris = isi => `<div class="fl-baris-tombol">${isi}</div>`;
    const pil = (k, opsi) => baris(opsi.map(([v, n]) => chip('g-set', `${k}|${v}`, String(st[k]) === String(v), n)).join(''));
    const sak = (k, nama) => chip('g-tog', k, !!st[k], `${nama}: ${st[k] ? 'Aktif' : 'Mati'}`);
    const saklar = (k, nama) => `<button type="button" role="switch" aria-checked="${!!st[k]}" class="fl-sak${st[k] ? ' is-on' : ''}" data-fla="g-tog" data-flx="${k}" ${dis}><i></i><span>${nama}</span></button>`;
    const f = (label, isi) => `<label class="fl-f"><span>${esc(label)}</span>${isi}</label>`;
    const teks = (label, path, v, ph, extra) => f(label, inpTeks(path, v, ph, extra));
    const sat = (label, path, v) => teks(label, path, v, 'pallet', 'list="fl-dl-gsat" data-flsat="satuan"');
    const judul = x => `<div class="fl-mut" style="margin-top:8px">${x}</div>`;
    const tarif = (k, nama) => `<label class="fl-kotak"><small>${esc(nama)}</small>${inpAngka(`t.${k}`, st.t[k])}</label>`;
    const xTombol = k => ed ? `<button type="button" class="fl-x" data-fla="${k === 'room' ? 'g-tog' : 'b-hapus'}" data-flx="${k}" aria-label="Hapus layanan" title="Hapus layanan">×</button>` : '';
    const kartu = (nama, k, isi) => `<div class="fl-item is-on"><div class="fl-item__h"><b class="fl-u" style="flex:1">${esc(nama)}</b>${k ? xTombol(k) : ''}</div>${isi}</div>`;
    const kartuSto = k => {
      const room = k === 'room', u = gUnit(st, k), sewa = gSewa(u), per = gPerT(st.per[k]) || (k === 'frozen' || room ? 'bulan' : 'hari');
      const opsiPer = sewa ? [['bulan', 'Per bulan'], ['tahun', 'Per tahun']] : [['hari', 'Per hari'], ['bulan', 'Per bulan']], perKetik = !!kt[`per.${k}`] || !opsiPer.some(o => o[0] === per);
      const polos = u.replace(/^per /i, ''), opsiSat = ['pallet', 'ton', 'CBM', 'revenue ton'], satKetik = !!kt[`sat.${k}`] || !opsiSat.includes(polos);
      const nama = room
        ? cold ? teks('Nama di PDF', 'nm.room', (st.nm || {}).room ?? G_NM.room, G_NM.room)
          : teks('Nama gudang / blok', 'blok', st.blok ?? String((st.nm || {}).room || '').replace(/^Sewa /, ''), 'Gudang G', 'list="fl-dl-gblok" data-flsat="blok"')
        : teks('Nama di PDF', `nm.${k}`, (st.nm || {})[k] ?? G_NM[k], G_NM[k]);
      const ket = room ? teks('Luas / kapasitas (opsional)', 'luas', st.luas, '80 m² · ±40 pallet') : teks('Keterangan (opsional)', cold ? `suhu.${k}` : `nt.${k}`, cold ? st.suhu[k] : (st.nt || {})[k] ?? G_NT[k], 'kosong = tidak tampil');
      return kartu(gNama(st, k), k, `<div class="fl-grid2">${nama}${ket}</div>
        ${baris(chip('g-jenis', `${k}|satuan`, !sewa, 'Per satuan') + chip('g-jenis', `${k}|sewa`, sewa, cold ? 'Sewa 1 room / blok' : 'Sewa gudang / blok'))}
        ${judul('Periode tarif')}${baris(opsiPer.map(([v, n]) => chip('g-per', `${k}|${v}`, !perKetik && per === v, n)).join('') + chip('g-per', `${k}|`, perKetik, '+ Ketik periode'))}${perKetik ? teks('Periode (mis. 3 bulan)', `per.${k}`, per, '3 bulan') : ''}
        ${sewa ? '' : `${judul('Satuan')}${baris(opsiSat.map(v => chip('g-sat', `${k}|${v}`, !satKetik && polos === v, v.charAt(0).toUpperCase() + v.slice(1))).join('') + chip('g-sat', `${k}|`, satKetik, '+ Ketik satuan'))}${satKetik ? sat('Satuan (ketik atau pilih)', `un.${k}`, polos) : ''}`}
        <div class="fl-grid2">${tarif(k, `Tarif ${gPer1(polos)} / ${per}`)}${room ? teks('Minimum sewa (opsional)', 'rmin', st.rmin, '3 bulan') : teks(`Minimum ${sewa ? 'sewa' : polos} (opsional)`, `min.${k}`, st.min[k], 'kosong = tidak tampil')}</div>
        ${teks('Catatan (opsional)', `cat.${k}`, st.cat[k], 'maks. 90 huruf', 'maxlength="90"')}
        ${room ? `${saklar('bundel', 'Termasuk handling')}` : ''}`);
    };
    const hand = k => kartu(gNama(st, k), k, `<div class="fl-grid2">${teks('Keterangan (opsional)', `nt.${k}`, (st.nt || {})[k] ?? G_NT[k], 'kosong = tidak tampil')}${sat('Satuan (ketik atau pilih)', `un.${k}`, (st.un[k] || st.hsat || 'pallet').replace(/^per /, ''))}</div><div class="fl-harga fl-harga--satu">${tarif(k, 'Tarif')}</div>`);
    const va = k => kartu(gNama(st, k), k, `<div class="fl-grid2">${teks('Nama di PDF', `nm.${k}`, (st.nm || {})[k] ?? G_NM[k], G_NM[k])}${teks('Keterangan (opsional)', `nt.${k}`, (st.nt || {})[k] ?? G_NT[k], 'kosong = tidak tampil')}${k === 'label' || k === 'wrap' ? sat('Satuan (ketik atau pilih)', `un.${k}`, gUnit(st, k)) : teks('Satuan', `un.${k}`, unB(st, k, G_UN[k]))}</div><div class="fl-harga fl-harga--satu">${tarif(k, 'Tarif')}</div>`);
    const tambahan = (k, tombol) => { const sto = k === 'cold' || k === 'dry'; return htmlTambahan(st, k, sto ? [['Nama varian ruang', 'n'], ['Keterangan', 'k'], ['Satuan', 'u'], ['Periode', 'p'], ['Minimum', 'm'], ['Catatan', 'c'], ['Tarif (Rp)', 't', 'n']] : [['Nama layanan', 'n'], ['Keterangan', 'k'], ['Satuan', 'u'], ['Tarif (Rp)', 't', 'n']], tombol); };
    const ks = [...gKunciSto(st), ...(gRoom(st) ? ['room'] : [])], hk = [...(st.pecah ? ['hIn', 'hOut'] : ['hGab']), ...(st.kont ? ['h20', 'h40'] : [])], vk = ['label', 'wrap', ...(st.kecil ? ['pack', 'pick', 'kit'] : [])];
    const pulih = l => chipPulih('b-pulih', l.filter(k => hpsB(st, k)).map(k => [k, gNama(st, k)]));
    const konsepKetik = !!kt.konsep || !['', 'Dedicated'].includes(st.konsep || ''), kunciLuas = st.kunciT === 'luas' || (!st.kunciT && /m²|m2/i.test(st.kunci || ''));
    return `<div class="fl-bagian">1. Gudang dan tipe</div>
      <div class="fl-grid2">${teks('Nama gudang', 'spek.nama', sp.nama, 'Gudang Marunda')}${teks('Alamat (muncul di lampiran foto)', 'spek.alamat', sp.alamat, 'Jalan, nomor, kawasan')}${teks('Kota', 'spek.kota', sp.kota, 'Jakarta Utara')}${f('Biaya lembur per jam (Rp)', inpAngka('lembur', st.lembur, '350.000'))}</div>
      ${judul('Tipe gudang')}${pil('tipe', [['cold', 'Cold storage'], ['dry', 'Dry storage']])}
      ${baris((cold ? sak('cool', 'Cool room') : '') + sak('room', cold ? 'Sewa 1 room' : 'Sewa gudang / blok'))}
      <div class="fl-bagian">2. Konsep sewa (opsional)</div>
      ${baris(chip('g-konsep', 'Dedicated', !konsepKetik && st.konsep === 'Dedicated', 'Dedicated') + chip('g-konsep', '', konsepKetik, '+ Ketik konsep'))}${konsepKetik ? teks('Konsep', 'konsep', st.konsep, 'Konsep sewa') : ''}
      ${judul('Yang dikunci')}${baris(chip('g-kunci', 'room', !kunciLuas && !!st.kunci, cold ? '1 room' : '1 blok') + chip('g-kunci', 'luas', kunciLuas, 'Luas (m²)'))}${teks(kunciLuas ? 'Luas yang dikunci' : cold ? 'Jumlah room' : 'Jumlah blok', 'kunci', st.kunci, kunciLuas ? '200 m²' : cold ? '1 room' : '1 blok')}
      ${judul('Masa sewa')}${pil('masaTipe', [['min', 'Minimum'], ['tetap', 'Tetap']])}${teks('Lama sewa', 'masa', st.masa, '12 bulan')}<div class="fl-mut">Tampil di samping Tipe gudang dan Varian. Kosong = tidak tampil.</div>
      <div class="fl-bagian">3. Tarif storage</div>
      <div class="fl-grid2" style="align-items:start">${ks.filter(k => !hpsB(st, k)).map(kartuSto).join('')}</div>${pulih(ks)}${tambahan(cold ? 'cold' : 'dry', '+ Tambah varian ruang')}
      ${gRoom(st) ? `${baris(sak('dep', 'Deposit'))}${st.dep ? `${pil('dm', [['min', 'Sesuai minimum masa'], ['1', '1 bulan'], ['2', '2 bulan'], ['bebas', 'Nominal bebas']])}${st.dm === 'bebas' ? `<div class="fl-grid2">${f('Nominal deposit (Rp)', inpAngka('depNom', st.depNom, '0'))}</div>` : ''}<div class="fl-mut">Deposit: ${esc(gRp(gDep(st)))}</div>` : ''}` : ''}
      <div class="fl-bagian">4. Handling dan value added</div>
      ${pil('pecah', [['false', 'Gabung in & out'], ['true', 'Pisah in / out']])}${baris(sak('kont', 'Handling container 20/40 ft') + sak('kecil', 'Layanan paket kecil'))}
      ${hk.filter(k => !hpsB(st, k)).map(hand).join('')}${pulih(hk)}${tambahan('hand', '+ Tambah layanan handling')}
      ${vk.filter(k => !hpsB(st, k)).map(va).join('')}${pulih(vk)}${tambahan('va', '+ Tambah layanan value added')}
      <div class="fl-bagian">5. Pembayaran</div>
      ${saklar('cash', 'Pembayaran cash')}
      ${st.cash ? '' : `<div class="fl-grid2">${f('TOP (hari)', inpAngka('top', st.top, '14', 'data-asing'))}</div>${pil('denda', [['true', 'Ada denda'], ['false', 'Tanpa denda']])}${st.denda !== false ? `<div class="fl-grid2">${f('Denda keterlambatan (% per bulan)', inpAngka('dendaPct', st.dendaPct, '2', 'data-asing'))}</div>` : ''}`}
      <div class="fl-bagian">6. Lampiran foto gudang <span class="fl-opsi">2 sampai 6 foto, judul bisa diubah; tanpa foto = tanpa lampiran</span></div>
      <div class="fl-galeri">${(st.foto || []).map((x, i) => `<figure><img src="${esc(x.src)}" alt="" loading="lazy"><figcaption>${inpTeks(`foto.${i}.judul`, x.judul, 'Judul foto')}${inpTeks(`foto.${i}.ket`, x.ket, 'Keterangan')}</figcaption>${ed ? `<button type="button" class="fl-x" data-fla="foto-hapus" data-flx="foto.${i}" aria-label="Hapus foto" title="Hapus foto">×</button>` : ''}</figure>`).join('')}</div>
      ${ed ? `<label class="fl-unggah"><input type="file" accept="image/*" multiple data-flfoto="foto"> + Tambah foto gudang</label>` : ''}<div class="fl-mut">${(st.foto || []).length ? `${st.foto.length} foto${st.foto.length > 6 ? ' (hanya 6 pertama yang dicetak)' : ''}.` : 'Belum ada foto.'}</div>${datalist('fl-dl-gsat', [...new Set([...G_SATUAN, ...gSatSimpan('satuan')])])}${datalist('fl-dl-gblok', gSatSimpan('blok'))}`;
  },
  aksi(a, x, st) {
    pastikanG(st); if (aksiB(a, x, st)) return true;
    if (a === 'g-set') { const [k, v] = String(x).split('|'); st[k] = k === 'denda' || k === 'pecah' ? v === 'true' : v; return true; }
    const kt = st.ketik = st.ketik || {}, [k0, v0] = String(x).split('|');
    if (a === 'g-jenis') { st.un[k0] = v0 === 'sewa' ? (gCold(st) ? 'per room' : 'per blok') : 'pallet'; if (v0 === 'sewa') st.per[k0] = 'bulan'; return true; }
    if (a === 'g-per') { kt[`per.${k0}`] = !v0; if (v0) st.per[k0] = v0; return true; }
    if (a === 'g-sat') { kt[`sat.${k0}`] = !v0; if (v0) st.un[k0] = v0; return true; }
    if (a === 'g-konsep') { kt.konsep = !x; st.konsep = x && st.konsep === x ? '' : String(x); return true; }
    if (a === 'g-kunci') { st.kunciT = String(x); st.kunci = x === 'luas' ? '' : gCold(st) ? '1 room' : '1 blok'; return true; }
    if (a === 'g-tog') { st[x] = !st[x]; return true; }
    if (a === 'g-tambah' && G_X[x]) { gX(st, x).push(x === 'cold' || x === 'dry' ? { n: '', k: '', u: 'pallet', p: 'hari', m: '', c: '', t: null } : { n: '', k: '', u: x === 'hand' ? gPer1(st.hsat || 'pallet') : 'per pcs', t: null }); return true; }
    if (a === 'g-hapus') { const [k, i] = String(x).split('|'); if (G_X[k]) gX(st, k).splice(+i, 1); return true; }
    if (a === 'foto-hapus') { const i = +String(x).split('.').pop(); st.foto.splice(i, 1); return true; }
    return false;
  },
  ubah() { return false; },
  baris(st) {
    pastikanG(st); const lk = this.liniKey(st), p = (item, satuan, jual, bagian) => ({ item, satuan, jual, modal: 0, bagian, liniKey: lk });
    return [...gSto(st).map(r => p(r.k === 'room' ? r.nm : `Storage ${r.nm}`, `${gPer1(r.un.replace(/^per /, ''))} · per ${r.per}`, r.t, 'Storage')), ...gLay(st).map(r => p(r.nm, r.un, r.t, r.bag))];
  },
  dok(st) {
    pastikanG(st); const cold = gCold(st), sto = gSto(st), lay = gLay(st), sel = v => ({ v: v || '' });
    const blok = sto.length || lay.length ? [{ jenis: 'gd', cold, baris: [
      ...sto.map(r => ({ jn: 's', lv: r.lv, c: [sel(r.nm), sel(r.ket), { v: '', sat: `${gPer1(r.un.replace(/^per /, ''))} · per ${r.per}` }, { v: r.t }, sel(r.min), sel(r.bundel ? 'Termasuk handling' : ''), sel(r.cat)] })),
      ...lay.map(r => ({ jn: 'l', c: [sel(r.nm), sel(r.ket), sel(r.un), { v: r.t }] }))] }] : [];
    const masa = String(st.masa || '').trim();
    const info = [['Tipe gudang', cold ? 'Cold storage' : 'Dry storage'], ['Varian', [...new Set(sto.filter(r => r.k !== 'room').map(r => r.nm.replace(/ (room|stack)$/i, '').trim()))].filter(n => !/^storage$/i.test(n)).join(' · ')], ['Konsep', [st.konsep, st.kunci].map(x => String(x || '').trim()).filter(Boolean).join(' · ')], ['Masa sewa', masa && st.masaTipe === 'min' ? `minimum ${masa}` : masa], ['Deposit', gDep(st) ? gRp(gDep(st)) : '']];
    const f = gFotoAda(st);
    return { blok, skUtuh: cold, info: info.filter(x => String(x[1] || '').trim()), infoChip: true, catatan: [], ...(f.length >= 2 ? { galLamp: { cap: 'Lampiran: Foto Gudang', sub: gAlamat(st), foto: f.map(x => ({ src: x.src, judul: x.judul || '', ket: x.ket || '' })) } } : {}) };
  },
  /* S&K Gudang sudah lengkap (disepakati): butir Umum pustaka tidak ditambahkan */
  tncGanti(st) { pastikanG(st); return Object.assign([{ judul: '', items: gSk(st) }], { tanpaUmum: true }); },
  cek(st) {
    pastikanG(st); const pk = [], n = (st.foto || []).length;
    if (!st.spek.nama) pk.push('Nama gudang belum diisi.'); if (!String(st.spek.alamat || '').trim()) pk.push('Alamat gudang belum diisi (muncul di S&K dan lampiran foto).');
    if (n === 1) pk.push('Lampiran foto butuh minimal 2 foto; dengan 1 foto, lampiran tidak dicetak.');
    if (gRoom(st) && st.dep && st.dm === 'bebas' && !(num(st.depNom) > 0)) pk.push('Nominal deposit belum diisi.');
    if (gRoom(st) && num(st.t.room) > 0 && st.masaTipe === 'min' && gBulanMin(st) && parseInt(st.masa, 10) > gBulanMin(st)) pk.push('Minimum masa sewa di konsep lebih lama daripada minimum sewa di tarif room.');
    const xb = cekTambahan(gXkunci(st).flatMap(k => gX(st, k)));
    if (xb.tanpaTarif) pk.push('Ada baris tambahan tanpa tarif; baris itu tidak dicetak.');
    return { galat: xb.tanpaNama ? ['Isi nama pada baris tambahan yang sudah bertarif.'] : this.baris(st).length ? [] : ['Isi minimal satu tarif gudang.'], peringatan: pk };
  }
};
LINI.gudang = { key: 'gudang', mesin: 'gudang', nama: 'Gudang (Cold dan Dry)', judul: 'Penawaran Jasa Pergudangan', ket: 'Satu template untuk Cold atau Dry: tarif storage per varian, handling, value added, sewa room atau blok, konsep sewa, S&K dinamis, lampiran foto.', katLini: 'gudang',
};

/* ============================ MESIN 7: GUDANG PLB (20 Des 2026) ============================ */
/* kesepakatan: docs/kesepakatan/quotation-plb.md. Blok A dan C selalu ada; B, D, E, F, G, H dan lampiran foto bersaklar; huruf blok mengikuti blok yang terbit.
   Baris tabel: satu harga [kunci, nama, ket, satuan]; dua harga [nama, ket, [kunci, satuan], [kunci, satuan]]. Harga jual saja (seperti Gudang), tanpa modal. */
const PLB_RT = 'Revenue ton = nilai aktual tertinggi antara tonase dan CBM';
const PLB_BLOK = [
  { k: 'a', cap: 'PLB administrasi service', sub: 'Dokumen kepabeanan dan segel', baris: [['bcIn', 'Pemasukan barang (BC 1.6 / 2.7 / 4.0 / 4.1)', 'Per dokumen', 'per dokumen'], ['bcOut', 'Pengeluaran barang (BC 2.8 / 3.3 / P3BET)', 'Per dokumen', 'per dokumen'], ['eseal', 'E-Seal', 'Segel elektronik', 'per container']] },
  { k: 'b', cap: 'Customs clearance handling', sub: 'Penanganan kepabeanan per kontainer atau LCL', kol: ['Layanan', 'Pertama', 'Selanjutnya'], baris: [
    ['Handling 20 ft', 'Per container', ['cc20a', 'container pertama'], ['cc20b', 'container berikutnya']], ['Handling 40 ft', 'Per container', ['cc40a', 'container pertama'], ['cc40b', 'container berikutnya']],
    ['Handling LCL', 'Tonase atau CBM, mana yang lebih tinggi', ['lclA', '2 ton / 2 CBM pertama'], ['lclB', 'per ton / CBM tambahan']]] },
  { k: 'c', cap: 'Handling', sub: 'Bongkar muat · per container atau per revenue ton', baris: [['h20', 'Handling container 20 ft', 'Satu kegiatan: in atau out, tarif sama', 'per container 20 ft'], ['h40', 'Handling container 40 ft', 'Satu kegiatan: in atau out, tarif sama', 'per container 40 ft'], ['hIn', 'Handling in', PLB_RT, 'per revenue ton'], ['hOut', 'Handling out', PLB_RT, 'per revenue ton']] },
  { k: 'd', cap: 'Lift on / lift off dan moving', sub: 'Pemindahan container dan kargo · per revenue ton', baris: [['lolo20', 'Lift on / lift off 20 ft', 'Naik atau turun container 20 ft', 'per revenue ton'], ['lolo40', 'Lift on / lift off 40 ft', 'Naik atau turun container 40 ft', 'per revenue ton'], ['move', 'Moving / shifting', 'Pemindahan pallet atau kargo dengan forklift', 'per revenue ton']] },
  { k: 'e', cap: 'Storage', sub: 'Penyimpanan berikat · indoor atau outdoor, harian atau bulanan', kol: ['Layanan', 'Harian', 'Bulanan'], baris: [
    ['Storage indoor', PLB_RT, ['sInH', 'per revenue ton / hari'], ['sInB', 'per revenue ton / bulan']], ['Storage outdoor', PLB_RT, ['sOutH', 'per revenue ton / hari'], ['sOutB', 'per revenue ton / bulan']],
    ['Storage curah indoor', PLB_RT, ['sCInH', 'per revenue ton / hari'], ['sCInB', 'per revenue ton / bulan']], ['Storage curah outdoor', PLB_RT, ['sCOutH', 'per revenue ton / hari'], ['sCOutB', 'per revenue ton / bulan']]] },
  { k: 'f', cap: 'Trucking', sub: 'Tarik kontainer dari pelabuhan ke gudang PLB atau sebaliknya', kol: ['Rute', '20 ft', '40 ft'], baris: [
    ['Tanjung Priok → Gudang PLB', 'per trip', ['tpIn20'], ['tpIn40']], ['Gudang PLB → Tanjung Priok', 'per trip', ['tpOut20'], ['tpOut40']], ['Pelabuhan lain → Gudang PLB', 'per trip, sesuai rute', ['plIn20'], ['plIn40']]] },
  { k: 'g', cap: 'Lainnya', sub: 'Layanan pendukung', baris: [['lartas', 'Lartas', 'Pengurusan larangan dan pembatasan', 'per dokumen'], ['surv', 'Surveyor', 'Pemeriksaan oleh surveyor', 'per kegiatan'], ['insp', 'Inspection', 'Inspeksi barang', 'per kegiatan'],
    ['inv', 'Inventory management (inbound dan outbound)', 'Pengelolaan stok, penerimaan, dan pengeluaran barang', 'per bulan'], ['fisik', 'Pemeriksaan fisik barang', 'Didampingi petugas Bea Cukai', 'per kegiatan'], ['mutasi', 'Laporan mutasi barang', 'Bulanan', 'per laporan']] },
  { k: 'h', cap: 'Overtime', sub: 'Di luar jam kerja operasional', kol: ['Layanan', 'Hari kerja', 'Hari libur'], baris: [['Overtime', 'Tarif hari kerja dan hari libur berbeda', ['otK', 'per jam'], ['otL', 'per jam']]] }
];
/* template ver 4 (kesepakatan 2 Jan 2027, prototipe form-blok-layanan): dipakai quotation baru; PLB_BLOK (ver 3) tetap untuk yang lama */
const P1 = (k, n, u) => [k, n, '', u], P2 = (n, a, ua, b, ub) => [n, '', [a, ua], [b, ub]];
const PLB_BLOK4 = [
  { k: 'a', cap: 'PLB administrasi service', sub: 'Dokumen kepabeanan dan segel', baris: [P1('bcIn', 'Pemasukan barang (BC 1.6 / 2.7 / 4.0 / 4.1)', 'per dokumen'), P1('bcOut', 'Pengeluaran barang (BC 2.8 / 3.3 / P3BET)', 'per dokumen'), P1('eseal', 'E-Seal', 'per unit / trip')] },
  { k: 'b', cap: 'Customs clearance handling', sub: 'Penanganan kepabeanan per kontainer, LCL, atau breakbulk', kol: ['Layanan', 'Pertama', 'Selanjutnya'], baris: [
    P2('Handling 20 ft', 'cc20a', 'container pertama', 'cc20b', 'container berikutnya'), P2('Handling 40 ft', 'cc40a', 'container pertama', 'cc40b', 'container berikutnya'),
    P2('Handling LCL', 'lclA', '2 CBM pertama', 'lclB', 'per CBM berikutnya'), P2('Breakbulk', 'bbA', '1–3 revenue ton', 'bbB', 'per revenue ton di atas 3')] },
  { k: 'c', cap: 'Handling gudang', sub: 'Bongkar muat in dan out di gudang', baris: [P1('h20', 'Handling container 20 ft', 'per container'), P1('h40', 'Handling container 40 ft', 'per container'), P1('hIn', 'Handling LCL in', 'per revenue ton'), P1('hOut', 'Handling LCL out', 'per revenue ton')] },
  { k: 'd', cap: 'Lift on / lift off dan moving', sub: 'Pemindahan container dan kargo', baris: [P1('lolo20', 'Lift on / lift off 20 ft', 'per container'), P1('lolo40', 'Lift on / lift off 40 ft', 'per container'), P1('move', 'Moving / shifting', 'per container')] },
  { k: 'e', cap: 'Storage', sub: 'Indoor atau outdoor, harian atau bulanan', kol: ['Layanan', 'Harian', 'Bulanan'], baris: [
    P2('Storage indoor', 'sInH', 'per revenue ton / hari', 'sInB', 'per m² / bulan'), P2('Storage outdoor', 'sOutH', 'per revenue ton / hari', 'sOutB', 'per m² / bulan')] },
  { k: 'f', cap: 'Trucking', sub: 'Per trip, pelabuhan ke gudang PLB atau sebaliknya', kol: ['Layanan', '20 ft', '40 ft'], baris: [['Repo Gudang PLB', '', ['rp20'], ['rp40']], ['Import Gudang PLB', '', ['im20'], ['im40']]] },
  { k: 'i', cap: 'Trucking LCL', sub: 'Pelabuhan ke gudang PLB', kol: ['Layanan', 'Pertama', 'Selanjutnya'], baris: [P2('Trucking LCL', 'tlA', '2 CBM pertama', 'tlB', 'per CBM berikutnya')] },
  { k: 'g', cap: 'Lainnya', sub: 'Layanan pendukung', baris: [P1('lartas', 'Lartas surveyor inspection', 'per kegiatan'), P1('inv', 'Inventory management (inbound dan outbound)', 'per bulan'), P1('fisik', 'Pemeriksaan fisik barang', 'per kegiatan'), P1('mutasi', 'Laporan mutasi barang', 'per laporan')] },
  { k: 'h', cap: 'Overtime', sub: 'Di luar jam kerja operasional', kol: ['Layanan', 'Hari kerja', 'Hari libur'], baris: [['Overtime', '', ['otK', 'per jam'], ['otL', 'per jam']]] }
];
const v4 = st => st.ver === 4;
/* blok yang berlaku: template + blok buatan (st.bk), urutan (st.urut) dan judul (st.bn) bisa diubah di ver 4 */
const plbBlok = st => {
  if (!v4(st)) return PLB_BLOK;
  const semua = [...PLB_BLOK4, ...(st.bk || []).filter(b => /^z[\w-]+$/.test(b.id)).map(b => ({ k: b.id, buatan: true, cap: 'Blok baru', sub: '', ...(b.dua ? { kol: ['Layanan', 'Pertama', 'Selanjutnya'] } : {}), baris: [] }))];
  const u = st.urut || [], pos = d => { const i = u.indexOf(d.k); return i < 0 ? u.length + semua.indexOf(d) : i; };
  return [...semua].sort((a, b) => pos(a) - pos(b)).map(d => { const n = (st.bn || {})[d.k] || {}; return { ...d, cap: String(n.cap ?? '').trim() || d.cap, sub: String(n.sub ?? d.sub).trim() }; });
};
/* judul kolom tabel PDF; di ver 4 bisa diketik per blok */
const plbKepala = d => d.kol || ['Layanan', 'Satuan', 'Tarif'];
const plbJudulKol = (st, d, j) => (v4(st) && String((st.bn || {})[d.k]?.['h' + j] ?? '').trim()) || plbKepala(d)[j];
const plbTerbuka = (st, d) => d.buatan || (!v4(st) && (d.k === 'a' || d.k === 'c')) || !!st.sak[d.k];
const plbBawaan = () => (C().plbBawaan ? C().plbBawaan() : null) || {};
const plbKunci = r => typeof r[0] === 'string' && r.length === 4 && !Array.isArray(r[2]) ? [r[0]] : [r[2][0], r[3][0]];
const plbNama = r => plbKunci(r).length === 1 ? r[1] : r[0];
const awalP = (ver = 4) => ({ ver, spek: { nama: '', alamat: '', kota: '' }, sak: { b: 1, d: 1, e: 1, f: 1, g: 1, h: 1, ft: 1, ot: 1, mb: 1, md: 1, dp: 1, dg: 1, sab: 0 }, luas: 2000, masa: null, dm: 'min', depBln: 2, depNom: null, tr: '7', tj: 30,
  t: Object.fromEntries((ver === 4 ? PLB_BLOK4 : PLB_BLOK).flatMap(d => d.baris.flatMap(r => plbKunci(r))).map(k => [k, null])), foto: [],
  ...(ver === 4 ? { sak: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1, h: 1, i: 1, ft: 1, ot: 1, mb: 1, md: 1, dp: 1, dg: 1, sab: 0 }, dm: 'bln' } : {}) });
/* indeks layanan di daftar lama (mesin 'pilih': b0..b15) -> kunci harga baru; LOLO lama per kontainer dan sewa dedicated per m2 tidak punya padanan satuan, jadi tidak dibawa */
const PLB_LAMA = { b0: 'bcIn', b1: 'bcIn', b4: 'hIn', b5: 'hOut', b6: 'cc20a', b7: 'cc20b', b8: 'cc40a', b9: 'cc40b', b10: 'eseal', b11: 'sInH', b12: 'sInB', b13: 'otK', b14: 'otL' };
const pastikanP = st => {
  if (st.ver === 3 || st.ver === 4) return st;
  const lama = { ...st }; Object.keys(st).forEach(k => delete st[k]); Object.assign(st, awalP(3));
  const info = lama.info || {}; if (num(info.luas) > 0) st.luas = num(info.luas); if (num(info.masaBulan) > 0) st.masa = num(info.masaBulan);
  Object.entries(PLB_LAMA).forEach(([b, k]) => { const c = (lama.pilih || {})[b]; if (!c || ada(st.t[k])) return; const j = ada(c.jual) ? num(c.jual) : ada(c.modal) ? rekomendasiJual(num(c.modal), 'gudang_plb', k) : null; if (ada(j) && j > 0) st.t[k] = j; });
  st.foto = (lama.foto || []).filter(f => f && f.src).map(f => ({ src: f.src, judul: f.judul || '', ket: f.ket || '' }));
  return st;
};
/* baris tambahan per blok; blok dua harga memakai t dan t2 (satuan u dan u2, blok Trucking tanpa satuan) */
const plbX = (st, d) => gX(st, d.k).filter(b => String(b.n || '').trim() && (num(b.t) > 0 || num(b.t2) > 0));
const plbAda = (st, d) => plbX(st, d).length > 0 || d.baris.some(r => plbKunci(r).some(k => num(st.t[k]) > 0));
const plbPakai = st => plbBlok(st).filter(d => plbTerbuka(st, d) && plbAda(st, d));
const plbAktif = (st, k) => plbPakai(st).some(d => d.k === k);
const plbFoto = st => st.sak.ft ? (st.foto || []).filter(f => f && f.src).slice(0, 6) : [];
const plbMasa = st => num(st.masa) > 0 ? String(Math.round(num(st.masa))) : '';
/* S&K dinamis: tiap butir [Indonesia, English], kata kunci diberi **tebal**; butir tak berlaku dibuang, nomor otomatis */
const plbSk = st => {
  const A = k => plbAktif(st, k), s = st.sak, e = A('e'), al = gAlamat(st).replace(/\.+$/, ''), mn = plbMasa(st), luas = num(st.luas) > 0 ? fmt(num(st.luas)) : '2.000', tr = num(st.tr) > 0 ? num(st.tr) : 7, tj = num(st.tj) > 0 ? num(st.tj) : 30, L = [];
  const bln = n => `${n} month${+n > 1 ? 's' : ''}`;
  L.push([(al ? `**Lokasi gudang PLB:** ${al}. ` : '') + `**Jam operasional** Senin – Jumat 08:00 – 17:00${s.sab ? ', Sabtu 08:00 – 12:00 (setengah hari)' : ''}.` + (A('h') && s.ot ? ` Kendaraan yang tiba di luar jam operasional, atau bongkar muat yang berlangsung melewati pukul ${s.sab ? '17:00 (Senin – Jumat) atau 12:00 (Sabtu)' : '17:00'}, dikenakan **overtime** sesuai tarif Overtime (hari kerja atau hari libur).` : ''),
    (al ? `**PLB warehouse location:** ${al}. ` : '') + `**Operating hours** Monday – Friday 08:00 – 17:00${s.sab ? ', Saturday 08:00 – 12:00 (half day)' : ''}.` + (A('h') && s.ot ? ` Vehicles arriving outside operating hours, or loading and unloading that runs past ${s.sab ? '17:00 (Monday – Friday) or 12:00 (Saturday)' : '17:00'}, are charged **overtime** according to the Overtime rates (working day or holiday).` : '')]);
  L.push(['**Handling** dihitung per **revenue ton** (nilai aktual **tertinggi** antara tonase dan CBM) atau per **container 20/40 ft** (berlaku per satu kegiatan, in atau out)' + (e ? '; storage (indoor atau outdoor) ditagih harian atau bulanan sesuai skema yang dipilih.' : '.'),
    '**Handling** is calculated per **revenue ton** (the **highest** actual value of tonnage and CBM) or per **20/40 ft container** (applies per single activity, in or out)' + (e ? '; storage (indoor or outdoor) is charged daily or monthly according to the selected scheme.' : '.')]);
  if (e && (s.mb || s.md)) L.push([[s.mb ? '**Minimum pemakaian storage 1 bulan.**' : '', !s.md ? '' : v4(st) ? '**Tarif bulanan** (per m²) berlaku untuk sewa **dedicated** dengan **luas area dikunci**. Tanpa penguncian luas area, berlaku **tarif harian** per revenue ton (tonase atau CBM, mana yang lebih tinggi), indoor maupun outdoor.' : `**Tarif bulanan** hanya untuk sewa **dedicated** (min. ${luas} m², min. ${mn || '3, 6, hingga 12'} bulan) dan **ditagih penuh satu bulan**; di luar itu tarif harian.`].filter(Boolean).join(' '),
    [s.mb ? '**Minimum storage usage is 1 month.**' : '', !s.md ? '' : v4(st) ? 'The **monthly rate** (per m²) applies to **dedicated** rental with a **locked floor area**. Without a locked area, the **daily rate** per revenue ton (weight or CBM, whichever is higher) applies, indoor and outdoor.' : `The **monthly rate** applies only to **dedicated** rental (min. ${luas} m², min. ${mn ? bln(mn) : '3, 6, up to 12 months'}) and is **charged in full for one month**; otherwise the daily rate applies.`].filter(Boolean).join(' ')]);
  if (e && s.dp) {
    const d = st.dm === 'nom' && num(st.depNom) > 0 ? [`Rp ${angkaDok(st.depNom)}`, `Rp ${angkaDok(st.depNom)}`] : st.dm === 'bln' && num(st.depBln) > 0 ? [`${num(st.depBln)} bulan tarif sewa`, `${bln(num(st.depBln))} of rent`] : v4(st) ? ['2 bulan tarif sewa', '2 months of rent'] : ['nilai minimum masa sewa', 'the minimum rental period value'];
    L.push([`**Deposit** sewa **dedicated** sebesar **${d[0]}**, dibayar sebelum penyimpanan dimulai dan dikembalikan di akhir masa sewa setelah dikurangi kewajiban yang belum diselesaikan; **deposit hangus** bila ${v4(st) ? 'sewa diakhiri sebelum masa yang disepakati' : 'masa sewa minimum tidak tercapai'}.`,
      `The **deposit** for **dedicated** rental is **${d[1]}**, paid before storage begins and refunded at the end of the rental period after deducting any outstanding obligations; the **deposit is forfeited** if ${v4(st) ? 'the rental ends before the agreed period' : 'the minimum rental period is not met'}.`]);
  }
  L.push(['Barang mengikuti ketentuan **kepabeanan** yang berlaku.' + (s.dg ? ' Barang berbahaya (**DG**) wajib dikonfirmasi sebelum masuk gudang dengan melampirkan MSDS/SDS dan spesifikasi barang.' : ''),
    'Goods are subject to the prevailing **customs** regulations.' + (s.dg ? ' Dangerous goods (**DG**) must be confirmed before entering the warehouse by attaching the MSDS/SDS and product specifications.' : '')]);
  if (A('f')) L.push(['**Tarif trucking** per trip, belum termasuk biaya pelabuhan, lift on / lift off, dan penumpukan.', '**Trucking rates** are per trip and exclude port charges, lift on / lift off, and stacking.']);
  L.push([`**Biaya pihak ketiga** (otoritas, pelabuhan) dan **reimbursement** ditagih sesuai bukti, dengan termin pembayaran **${tr} hari** setelah invoice dan bukti diterima.`,
    `**Third-party costs** (authorities, port) and **reimbursements** are charged as per supporting evidence, with payment terms of **${tr} days** after the invoice and evidence are received.`]);
  L.push(['**Tarif belum termasuk PPN dan pajak yang timbul.** Perubahan harga dapat terjadi apabila terdapat perubahan tarif vendor, BBM, atau kebijakan pemerintah. Biaya tambahan akan dikonfirmasi terlebih dahulu sebelum kegiatan dilakukan.',
    '**Rates exclude VAT and other applicable taxes.** Prices may change if vendor rates, fuel prices, or government policy change. Additional costs will be confirmed before the activity is carried out.']);
  L.push([`**Pembayaran jasa** **${tj} hari** setelah invoice dan bukti kegiatan diterima, melalui transfer ke Bank Mandiri, Account No. 120-001117384-1, a.n PT Indo Sukses Logistik.`,
    `**Service payment** is due **${tj} days** after the invoice and activity evidence are received, by transfer to Bank Mandiri, Account No. 120-001117384-1, a.n. PT Indo Sukses Logistik.`]);
  return L.map(([teks, en]) => ({ teks, en }));
};
MESIN.plb = {
  awal() { const st = awalP(), d = plbBawaan(); st.t0 = {}; Object.keys(st.t).forEach(k => { if (num(d[k]) > 0) st.t[k] = st.t0[k] = num(d[k]); }); return st; },
  html(st) {
    pastikanP(st); const ed = bisaEdit(), s = st.sak, sp = st.spek;
    const chip = (a, x, aktif, teks) => `<button type="button" class="fl-chipbtn" data-fla="${a}" data-flx="${esc(x)}" aria-pressed="${aktif ? 'true' : 'false'}" ${ed ? '' : 'disabled'}>${esc(teks)}</button>`;
    const pil = (k, opsi) => `<div class="fl-baris-tombol">${opsi.map(([v, n]) => chip('p-set', `${k}|${v}`, String(st[k]) === String(v), n)).join('')}</div>`;
    const sak = (k, nama) => chip('p-tog', k, !!s[k], `${nama}: ${s[k] ? 'Aktif' : 'Mati'}`);
    const t0 = st.t0 || {}, tarif = (k, nama) => `<label class="fl-kotak"><small>${esc(nama)}</small>${inpAngka(`t.${k}`, st.t[k], '0', ada(t0[k]) && num(st.t[k]) === t0[k] ? 'data-bawaan' : '')}</label>`;
    const baris = (ks, nama, kids, ekor) => hpsB(st, ks[0]) ? '' : `<div class="fl-item is-on">${htmlNmB(st, ks, nama)}<div class="fl-harga" style="grid-template-columns:repeat(${kids.length},minmax(0,1fr))">${kids.join('')}</div>${ekor}</div>`;
    const tb = (a, x, teks, label) => ed ? `<button type="button" class="fl-x fl-x--teks" data-fla="${a}" data-flx="${esc(x)}" title="${label}" aria-label="${label}">${teks}</button>` : '';
    const judul = d => !v4(st) ? `<div class="fl-bagian fl-bagian--h"><span>${esc(d.cap)}</span></div>` : `<div class="fl-bagian fl-bagian--h"><span class="fl-grup-nama">${inpTeks(`bn.${d.k}.cap`, (st.bn?.[d.k] || {}).cap ?? d.cap, 'Nama blok', 'aria-label="Nama blok"')}</span>${tb('p-geser', `${d.k}|-1`, '↑', 'Naikkan blok')}${tb('p-geser', `${d.k}|1`, '↓', 'Turunkan blok')}${d.buatan ? tb('p-bhapus', d.k, '×', 'Hapus blok') : ''}</div>${inpTeks(`bn.${d.k}.sub`, (st.bn?.[d.k] || {}).sub ?? d.sub, 'Keterangan blok (opsional)', 'aria-label="Keterangan blok"')}<details class="fl-ntun" data-det="kol-${esc(d.k)}" ${[0, 1, 2].some(j => (st.bn?.[d.k] || {})['h' + j] !== undefined) ? 'open' : ''}><summary>Ubah judul kolom</summary><div class="fl-grid2">${plbKepala(d).map((h, j) => `<label class="fl-f"><span>Judul kolom ${j + 1}</span>${inpTeks(`bn.${d.k}.h${j}`, (st.bn?.[d.k] || {})['h' + j] ?? h)}</label>`).join('')}</div></details>`;
    const ket = (ks, ctt, satuan) => !v4(st) ? htmlNtUn(st, [...ctt, ...satuan]) : `${satuan.length ? `<div class="fl-grid2">${satuan.map(([j, k, nama, baku]) => `<label class="fl-f"><span>${esc(nama)}</span>${inpTeks(`${j}.${k}`, (st[j] || {})[k] ?? baku)}</label>`).join('')}</div>` : ''}${htmlNtUn(st, ctt)}`;
    const blok = d => judul(d) + d.baris.map(r => { const k = plbKunci(r); return k.length === 1 ? baris(k, r[1], [tarif(k[0], `Tarif ${r[3]}`)], ket(k, [['nt', k[0], 'Catatan', r[2]]], [['un', k[0], 'Satuan', r[3]]])) : baris(k, r[0], [tarif(k[0], plbJudulKol(st, d, 1) + (r[2][1] ? ` · ${r[2][1]}` : '')), tarif(k[1], plbJudulKol(st, d, 2) + (r[3][1] ? ` · ${r[3][1]}` : ''))], ket(k, [['nt', k[0], 'Catatan', r[1]]], r[2][1] ? [['un', k[0], `Satuan ${d.kol[1].toLowerCase()}`, r[2][1]], ['un', k[1], `Satuan ${d.kol[2].toLowerCase()}`, r[3][1]]] : [])); }).join('') + chipPulih('b-pulih', d.baris.map(r => [plbKunci(r)[0], nmB(st, plbKunci(r)[0], plbNama(r))]).filter(z => hpsB(st, z[0]))) + htmlTambahan(st, d.k, [[d.k === 'f' ? 'Rute' : 'Nama layanan', 'n'], ['Keterangan', 'k'], ...(!d.kol ? [['Satuan', 'u'], ['Tarif (Rp)', 't', 'n']] : d.k === 'f' ? [['20 ft', 't', 'n'], ['40 ft', 't2', 'n']] : [[`Satuan ${d.kol[1].toLowerCase()}`, 'u'], [`Tarif ${d.kol[1].toLowerCase()}`, 't', 'n'], [`Satuan ${d.kol[2].toLowerCase()}`, 'u2'], [`Tarif ${d.kol[2].toLowerCase()}`, 't2', 'n']])], d.k === 'f' ? '+ Tambah rute' : '+ Tambah layanan');
    const e = plbAktif(st, 'e'), ft = st.foto || [], daftar = plbBlok(st);
    return `<div class="fl-bagian">1. Gudang PLB dan blok layanan</div>
      <div class="fl-grid2"><label class="fl-f"><span>Nama gudang PLB</span>${inpTeks('spek.nama', sp.nama, 'Gudang PLB Marunda')}</label><label class="fl-f"><span>Kota</span>${inpTeks('spek.kota', sp.kota, 'Jakarta Utara')}</label>
        <label class="fl-f"><span>Alamat (muncul di S&amp;K dan lampiran foto)</span>${inpTeks('spek.alamat', sp.alamat, 'Jalan, nomor, kawasan')}</label></div>
      <div class="fl-mut" style="margin-top:8px">${v4(st) ? 'Blok layanan' : 'Blok layanan (A PLB administrasi service dan Handling selalu ada)'}</div>
      <div class="fl-baris-tombol">${daftar.filter(d => !d.buatan && (v4(st) || (d.k !== 'a' && d.k !== 'c'))).map(d => sak(d.k, d.cap)).join('')}</div>
      <div class="fl-bagian">2. Tarif</div>${daftar.filter(d => plbTerbuka(st, d)).map(blok).join('')}
      ${v4(st) && ed ? `<div class="fl-baris-tombol"><button type="button" class="fl-tambah fl-tambah--kecil" data-fla="p-btambah" data-flx="0">+ Tambah blok satu harga</button><button type="button" class="fl-tambah fl-tambah--kecil" data-fla="p-btambah" data-flx="1">+ Tambah blok dua harga</button>${window.__ISL?.master ? '<button type="button" class="fl-tambah fl-tambah--kecil" data-fla="p-bawaan" data-flx="1">Jadikan tarif ini bawaan PLB</button>' : ''}</div><div class="fl-mut">Tarif samar = bawaan; pekat = sudah diubah.</div>` : ''}
      <div class="fl-bagian">3. Syarat dan ketentuan <span class="fl-opsi">butir yang tidak berlaku hilang, nomor otomatis</span></div>
      <div class="fl-baris-tombol">${sak('ot', 'Butir overtime')}${sak('mb', 'Minimum storage 1 bulan')}${sak('md', 'Sewa dedicated')}${sak('dp', 'Deposit sewa')}${sak('dg', 'Barang berbahaya (DG)')}${sak('sab', 'Jam Sabtu')}</div>
      ${s.md && !v4(st) ? `<div class="fl-grid2"><label class="fl-f"><span>Min. luas sewa dedicated (m²)</span>${inpAngka('luas', st.luas, '2.000')}</label><label class="fl-f"><span>Min. masa sewa (bulan, kosong = 3, 6, hingga 12)</span>${inpAngka('masa', st.masa, '3, 6, 12')}</label></div>` : ''}
      ${s.dp ? `<div class="fl-mut">Besaran deposit sewa dedicated</div>${pil('dm', [...(v4(st) ? [] : [['min', 'Sesuai minimum masa sewa']]), ['bln', 'Sekian bulan sewa'], ['nom', 'Nominal bebas']])}${st.dm === 'bln' ? `<div class="fl-grid2"><label class="fl-f"><span>Jumlah bulan sewa</span>${inpAngka('depBln', st.depBln, '2')}</label></div>` : st.dm === 'nom' ? `<div class="fl-grid2"><label class="fl-f"><span>Nominal deposit (Rp)</span>${inpAngka('depNom', st.depNom, '0')}</label></div>` : ''}` : ''}
      <div class="fl-mut">Termin biaya pihak ketiga dan reimbursement</div>${pil('tr', [['7', '7 hari'], ['14', '14 hari']])}
      <div class="fl-grid2"><label class="fl-f"><span>Termin pembayaran jasa (hari)</span>${inpAngka('tj', st.tj, '30')}</label></div>
      <div class="fl-bagian">4. Lampiran foto gudang <span class="fl-opsi">2 sampai 6 foto, judul dan keterangan diisi di sini; tanpa foto = tanpa lampiran</span></div>
      <div class="fl-baris-tombol">${sak('ft', 'Lampiran foto gudang')}</div>
      ${s.ft ? `<div class="fl-galeri">${ft.map((f, i) => `<figure><img src="${esc(f.src)}" alt="" loading="lazy"><figcaption>${inpTeks(`foto.${i}.judul`, f.judul, 'Judul foto')}${inpTeks(`foto.${i}.ket`, f.ket, 'Keterangan')}</figcaption>${ed ? `<button type="button" class="fl-x" data-fla="foto-hapus" data-flx="foto.${i}" aria-label="Hapus foto" title="Hapus foto">×</button>` : ''}</figure>`).join('')}</div>
      ${ed ? `<label class="fl-unggah"><input type="file" accept="image/*" multiple data-flfoto="foto"> + Tambah foto gudang</label>` : ''}<div class="fl-mut">${ft.length ? `${ft.length} foto${ft.length > 6 ? ' (hanya 6 pertama yang dicetak)' : ''}.` : 'Belum ada foto.'}</div>` : ''}`;
  },
  aksi(a, x, st) {
    pastikanP(st); if (aksiB(a, x, st)) return true;
    if (a === 'p-set') { const [k, v] = String(x).split('|'); st[k] = v; return true; }
    const d = plbBlok(st).find(b => b.k === String(x).split('|')[0]);
    if (a === 'p-btambah') { const id = uidF('z'); (st.bk = st.bk || []).push({ id, dua: x === '1' }); gX(st, id).push(x === '1' ? { n: '', k: '', u: '', t: null, u2: '', t2: null } : { n: '', k: '', u: '', t: null }); return true; }
    if (a === 'p-bhapus') { st.bk = (st.bk || []).filter(b => b.id !== x); if (st.x) delete st.x[x]; return true; }
    if (a === 'p-geser') { const [k, arah] = String(x).split('|'), semua = plbBlok(st), u = semua.map(b => b.k), i = u.indexOf(k); let j = i + +arah; while (semua[j] && !plbTerbuka(st, semua[j])) j += +arah; if (j < 0 || j >= u.length) return false; [u[i], u[j]] = [u[j], u[i]]; st.urut = u; return true; }
    if (a === 'p-bawaan') { const t = Object.fromEntries(Object.entries(st.t).filter(([, v]) => num(v) > 0).map(([k, v]) => [k, num(v)])); Promise.resolve(C().simpanPlbBawaan?.(t)).then(() => { st.t0 = { ...t }; toast('Tarif bawaan PLB disimpan.'); }, e => toast(`<b>GAGAL menyimpan.</b> ${esc(e.message)}`, 'bahaya')); return true; }
    if (a === 'g-tambah' && d) { const c = d.baris[0] || ['', '', [], []]; gX(st, d.k).push(d.kol ? { n: '', k: d.k === 'f' ? 'per trip' : '', u: c[2][1] || '', t: null, u2: c[3][1] || '', t2: null } : { n: '', k: '', u: c[3] || '', t: null }); return true; }
    if (a === 'g-hapus' && d) { gX(st, d.k).splice(+String(x).split('|')[1], 1); return true; }
    if (a === 'p-tog') { st.sak[x] = st.sak[x] ? 0 : 1; return true; }
    if (a === 'foto-hapus') { const i = +String(x).split('.').pop(); st.foto.splice(i, 1); return true; }
    return false;
  },
  ubah() { return false; },
  baris(st) {
    pastikanP(st); const o = [];
    plbPakai(st).forEach(d => d.baris.forEach(r => { const k = plbKunci(r), n = nmB(st, k[0], plbNama(r)); k.forEach((kk, i) => { if (num(st.t[kk]) > 0) o.push({ item: k.length === 1 ? n : `${n} · ${plbJudulKol(st, d, i + 1)}`, satuan: unB(st, kk, k.length === 1 ? r[3] : r[i + 2][1]), jual: num(st.t[kk]), modal: 0, bagian: d.cap, liniKey: 'gudang_plb' }); }); }));
    plbPakai(st).forEach(d => plbX(st, d).forEach(b => [[b.t, b.u], [b.t2, b.u2]].slice(0, d.kol ? 2 : 1).forEach(([v, u], i) => { if (num(v) > 0) o.push({ item: b.n.trim() + (d.kol ? ` · ${plbJudulKol(st, d, i + 1)}` : ''), satuan: u || '', jual: num(v), modal: 0, bagian: d.cap, liniKey: 'gudang_plb' }); })));
    return o;
  },
  dok(st) {
    pastikanP(st); const blok = [], t = st.t, ada0 = n => num(n) > 0;
    const nm = (v, sat) => ({ v, b: true, ...(sat ? { sat } : {}) }), pr = (n, sat) => ({ v: hargaSel(n), rp: true, a: 'r', ...(sat && ada0(n) ? { sat } : {}) });
    plbPakai(st).forEach((d, i) => {
      const dua = !!d.kol, w = dua ? [280, 199, 199] : [280, 160, 238];
      const rows = d.baris.filter(r => plbKunci(r).some(k => ada0(t[k]))).map(r => { const k = plbKunci(r); return { c: k.length === 1 ? [nm(nmB(st, k[0], r[1]), ntB(st, k[0], r[2])), { v: unB(st, k[0], r[3]), a: 'r' }, pr(t[k[0]])] : [nm(nmB(st, k[0], r[0]), ntB(st, k[0], r[1])), pr(t[k[0]], unB(st, k[0], r[2][1])), pr(t[k[1]], unB(st, k[1], r[3][1]))] }; });
      rows.push(...plbX(st, d).map(b => ({ c: dua ? [nm(b.n.trim(), b.k), pr(b.t, b.u), pr(b.t2, b.u2)] : [nm(b.n.trim(), b.k), { v: b.u || '—', a: 'r' }, pr(b.t)] })));
      const { ct, ...kb } = kolCatatan(plbKepala(d).map((h, j) => ({ h: plbJudulKol(st, d, j), w: w[j], a: j ? 'r' : 'l' })), rows, dua ? [170, 190, 162, 162] : [166, 188, 152, 172]);
      blok.push({ jenis: 'tabel', q2: true, alir: true, kelas: `isl-kartu isl-kartu--dep g-b${dua ? ' g-2' : ''}${ct ? ' g-ct' : ''}`, headSendiri: true, huruf: String.fromCharCode(65 + i), cap: d.cap, sub: d.sub, ...kb });
    });
    const f = plbFoto(st);
    return { blok, info: [], catatan: [], ...(f.length >= 2 ? { galLamp: { cap: 'Lampiran: Foto Gudang PLB', sub: gAlamat(st), foto: f.map(x => ({ src: x.src, judul: x.judul || '', ket: x.ket || '' })) } } : {}) };
  },
  /* S&K PLB lengkap (disepakati): butir Umum pustaka tidak ditambahkan */
  tncGanti(st) { pastikanP(st); return Object.assign([{ judul: '', items: plbSk(st) }], { tanpaUmum: true }); },
  cek(st) {
    pastikanP(st); const pk = [], n = (st.foto || []).filter(f => f && f.src).length;
    if (!String(st.spek.nama || '').trim()) pk.push('Nama gudang PLB belum diisi.'); if (!String(st.spek.alamat || '').trim()) pk.push('Alamat gudang PLB belum diisi (muncul di S&K dan lampiran foto).');
    if (n === 1 && st.sak.ft) pk.push('Lampiran foto butuh minimal 2 foto; dengan 1 foto, lampiran tidak dicetak.');
    if (plbAktif(st, 'e') && st.sak.dp && st.dm === 'nom' && !(num(st.depNom) > 0)) pk.push('Nominal deposit belum diisi.');
    const xb = cekTambahan(plbBlok(st).filter(d => plbTerbuka(st, d)).flatMap(d => gX(st, d.k)));
    if (xb.tanpaTarif) pk.push('Ada baris tambahan tanpa tarif; baris itu tidak dicetak.');
    return { galat: xb.tanpaNama ? ['Isi nama pada baris tambahan yang sudah bertarif.'] : this.baris(st).length ? [] : ['Isi minimal satu tarif gudang PLB.'], peringatan: pk };
  }
};


/* ============================ MESIN 6: OPEN YARD ============================ */
/* Desain B (23 Nov 2026): harga dulu (pita Sewa lahan + kartu tarif + layanan tambahan + ketentuan), profil lahan sesudahnya, denah opsional jadi lampiran. */
const FAS_OY = ['Listrik (kapasitas daya)', 'Sumber air', 'Pagar keliling', 'CCTV', 'Security 24 jam', 'Toilet / kamar mandi', 'Office', 'Gudang indoor', 'Penerangan lampu area', 'Akses truk / trailer 40 ft', 'Timbangan truk', 'Pemadam kebakaran', 'Parkir'];
/* baris sewa ditandai `utama` supaya tetap dikenali setelah namanya diganti; tanpaSewa = dihapus dari penawaran */
const idxSewaOy = st => { if (st.tanpaSewa) return -1; const m = st.rows.findIndex(r => r.utama); if (m >= 0) return m; const i = st.rows.findIndex(r => /sewa lahan/i.test(r.u)); return i >= 0 ? i : st.rows.findIndex(r => r.grup === 'Sewa'); };
MESIN.oy = {
  awal() { return { spek: { nama: '', luas: '', alamat: '', kota: '', permukaan: 'Beton', maps: '', koord: '' }, fasilitas: FAS_OY.map(n => ({ nama: n, ada: false, detail: '' })), foto: [], citra: [], denah: [],
    rows: [{ u: 'Sewa lahan', s: 'per m²', p: 'bulanan', grup: 'Sewa' }, { u: 'Listrik (sesuai pemakaian)', s: 'per bulan', p: 'bulanan', grup: 'Layanan tambahan' }, { u: 'Air (sesuai pemakaian)', s: 'per bulan', p: 'bulanan', grup: 'Layanan tambahan' }].map((p, i) => ({ id: uidF('r'), ...p, modal: null, mk: null, jual: null, on: i === 0 })),
    mk: 20, minLuas: 1000, minMasa: 'Minimum 12 bulan', pembayaran: 'Di muka, per 3 bulan', luasSewa: '', deposit: 2, grupOpsi: ['Sewa', 'Layanan tambahan'] }; },
  hitung(st) { const si = idxSewaOy(st), sewa = si >= 0 ? st.rows[si] : st.tanpaSewa ? null : st.rows.find(r => r.on && /m²|m2/.test(r.s)), h = sewa ? jualBaris(st, sewa, 'open_yard') : null, min = num(st.minLuas) || 0, minta = num(st.luasSewa) || 0, tagih = Math.max(min, minta), est = ada(h) ? h * tagih : null, dep = ada(est) ? est * (num(st.deposit) || 0) : null; return { h, min, tagih, est, dep }; },
  html(st) {
    const sp = st.spek, prof = profilUntuk(['open_yard']), x = this.hitung(st), si = idxSewaOy(st), r0 = si >= 0 ? st.rows[si] : null, int = lihatInt();
    const m0 = r0 ? num(r0.modal) : null, mg = r0 ? margin(x.h, m0) : null, rendah = mg !== null && mg < targetLini('open_yard');
    if (r0) r0.utama = 1;
    const sewa = r0 ? `<div class="fl-item is-on"><div class="fl-item__h">${inpTeks(`rows.${si}.u`, r0.u, 'Sewa lahan', 'class="fl-u" aria-label="Nama layanan"')}${bisaEdit() ? '<button type="button" class="fl-x" data-fla="oy-sewa" aria-label="Hapus layanan" title="Hapus layanan">×</button>' : ''}</div><div class="fl-mut">per m² per bulan</div>
      <div class="fl-grid2"><label class="fl-f"><span>Luas disewa (m²)</span>${inpAngka('luasSewa', st.luasSewa, 'Kosongkan untuk pakai minimum')}</label><label class="fl-f"><span>Minimum luas sewa (m²)</span>${inpAngka('minLuas', st.minLuas, '1000')}</label></div>
      <div class="fl-harga ${int ? '' : 'fl-harga--satu'}">${int ? `<label class="fl-kotak"><small>Modal per m² (internal)</small>${inpAngka(`rows.${si}.modal`, r0.modal, '0')}</label>` : ''}<label class="fl-kotak"><small>Tarif jual per m²</small>${inpAngka(`rows.${si}.jual`, x.h, '0')}</label></div>
      ${int ? `<div data-flo ${mg === null ? 'hidden' : ''} class="fl-int ${rendah ? 'is-rendah' : ''}">Margin ${fmtPct(mg)} dari modal${rendah ? ' (di bawah target lini)' : ''}</div>` : rekomendasiHtml(m0, 'open_yard', r0.u)}</div>` : st.tanpaSewa ? chipPulih('oy-sewa', [['1', (st.rows.find(r => r.utama) || {}).u || 'Sewa lahan']]) : '<div class="fl-mut">Baris “Sewa lahan” tidak ada. Tambahkan lewat Tambah baris di Layanan tambahan.</div>';
    return `${prof.length && bisaEdit() ? `<div class="fl-grid2"><label class="fl-f"><span>Isi dari profil fasilitas (Master Rate &gt; Lokasi)</span><select data-flprofil="oy"><option value="">Pilih profil open yard…</option>${prof.map(p => `<option value="${esc(p.id)}">${esc(p.namaTampil || p.nama)}</option>`).join('')}</select></label></div>` : ''}
      <div class="fl-bagian">1. Sewa lahan dan ketentuan</div>${sewa}
      <div class="fl-grid2"><label class="fl-f"><span>Masa sewa (ketik bebas)</span>${inpTeks('minMasa', st.minMasa, 'Minimum 12 bulan', 'list="fl-dl-minmasa"')}${datalist('fl-dl-minmasa', ['Minimum 12 bulan', 'Minimum 6 bulan', '12 bulan', '24 bulan', '36 bulan'])}</label><label class="fl-f"><span>Pembayaran (ketik bebas)</span>${inpTeks('pembayaran', st.pembayaran, 'Di muka, per 3 bulan')}</label>
        <label class="fl-f"><span>Deposit jaminan (jumlah bulan sewa)</span>${inpAngka('deposit', st.deposit, '2')}</label></div>
      <div class="fl-ringkas" data-flout="oy">${this.ringkasHtml(x)}</div>
      <div class="fl-bagian">2. Layanan tambahan</div><div class="fl-mut">Centang lalu isi harga. Baris tercentang tanpa harga tampil “Sesuai pemakaian”.</div>
            ${htmlKatalog(st, 'open_yard', 'layanan', [{ k: 'u', nama: 'Nama layanan', ph: 'Biaya kebersihan lahan' }, { k: 's', nama: 'Satuan', ph: 'per bulan' }, { k: 'p', nama: 'Periode', opsi: ['bulanan', 'harian', 'sekali'] }, { k: 'modal', nama: 'Modal contoh (opsional, Rp)', num: true }], 'Tambah layanan ke katalog open yard', id => st.rows.some(r => r.cid === id))}
      ${htmlBarisTarif(st, 'open_yard', ['per m²', 'per bulan', 'per kontainer', 'per shipment'], ['bulanan', 'harian', 'sekali'], i => i !== si && !st.rows[i].utama)}${bisaEdit() ? '<button type="button" class="fl-tambah fl-tambah--kecil" data-fla="row-tambah">+ Tambah baris</button>' : ''}
      <div class="fl-bagian">3. Spesifikasi lahan</div>
      <div class="fl-grid2"><label class="fl-f"><span>Nama lokasi</span>${inpTeks('spek.nama', sp.nama, 'Open Yard Cikarang 1')}</label><label class="fl-f"><span>Luas lahan total (m²)</span>${inpAngka('spek.luas', sp.luas)}</label>
        <label class="fl-f"><span>Alamat</span>${inpTeks('spek.alamat', sp.alamat, 'Jalan, nomor, kawasan')}</label><label class="fl-f"><span>Kota</span>${inpTeks('spek.kota', sp.kota, 'Cikarang, Bekasi')}</label>
        <label class="fl-f"><span>Permukaan lahan</span>${pilihan('spek.permukaan', ['Beton', 'Paving block', 'Aspal', 'Tanah merah / urugan', 'Lainnya'], sp.permukaan)}</label><label class="fl-f"><span>Google Maps (link)</span>${inpTeks('spek.maps', sp.maps, 'https://maps.app.goo.gl/...', 'inputmode="url"')}</label>
        <label class="fl-f"><span>Koordinat (opsional)</span>${inpTeks('spek.koord', sp.koord, '-6.2000, 107.1500')}</label></div>
      <div class="fl-bagian">4. Fasilitas lahan</div>${htmlFasilitas(st)}
      <div class="fl-bagian">5. Galeri foto lahan</div>${htmlGaleri(st.foto, 'foto', 'Tambah foto lahan')}
      <div class="fl-bagian">6. Citra satelit atau foto udara</div>${htmlGaleri(st.citra, 'citra', 'Tambah citra satelit')}
      <div class="fl-bagian">7. Denah lahan <span class="fl-opsi">opsional · jadi lampiran penawaran</span></div>${htmlGaleri(st.denah, 'denah', 'Unggah denah / site plan')}`;
  },
  ringkasHtml(x) { return `<div><small>Luas ditagihkan</small><b>${fmt(x.tagih)} m²</b></div><div><small>Total sewa per bulan</small><b>${x.est !== null ? fmtRp(x.est) : '—'}</b></div><div><small>Deposit</small><b>${x.dep !== null ? fmtRp(x.dep) : '—'}</b></div>`; },
  out(st, root) { const el = root.querySelector('[data-flout="oy"]'); if (el) el.innerHTML = this.ringkasHtml(this.hitung(st)); },
  aksi(a, x, st, cfg, root) { if (a === 'oy-sewa') { st.tanpaSewa = !st.tanpaSewa; const u = st.rows.find(r => r.utama); if (u) u.on = !st.tanpaSewa; return true; } return aksiBersama(a, x, st, root); },
  ubah(path, st) { ubahBaris(path, st); return false; },
  profil(st, id) { terapkanProfil(st, profilUntuk(['open_yard']).find(p => p.id === id), 'citra'); },
  katItem(cfg, grup, v) { if (!v.u) throw new Error('Nama layanan wajib diisi.'); return { grup: 'layanan', u: v.u, s: v.s || 'per bulan', p: v.p || 'bulanan', modal: num(v.modal), label: v.u }; },
  katPilih(st, c, on) { if (on) st.rows.push({ id: uidF('r'), u: c.u, s: c.s, p: c.p, modal: ada(c.modal) ? c.modal : null, mk: null, jual: null, on: true, cid: c.id, grup: 'Layanan tambahan' }); else st.rows = st.rows.filter(r => r.cid !== c.id); },
  hapusKatalog(st, cfg, id) { st.rows = st.rows.filter(r => r.cid !== id); },
  baris(st) { return barisTarif(st, 'open_yard'); },
  dok(st) {
    const sp = st.spek, x = this.hitung(st), f = st.fasilitas.filter(z => z.ada), dep = num(st.deposit) || 0, si = idxSewaOy(st), nama = String(sp.nama || '').trim(), blok = [], ns = (si >= 0 && String(st.rows[si].u || '').trim()) || 'Sewa lahan';
    const bayar = (r, j) => ada(j) && j > 0 ? { v: angkaDok(j), rp: true, a: 'r', b: true } : { v: 'Sesuai pemakaian', a: 'r' };
    if (ada(x.h) && x.h > 0) {
      blok.push({ jenis: 'jalur', kartu: true, warna: 'isl', teks: `${ns} — Dedicated`, teksEn: `${ns === 'Sewa lahan' ? 'Land rental' : ns} — Dedicated` });
      blok.push({ jenis: 'tabel', kelas: 'isl-kartu isl-kartu--cc isl-kartu--oy', kolom: [{ h: 'Uraian', hEn: 'Description', w: 38, a: 'l' }, { h: 'Luas', hEn: 'Area', w: 14, a: 'r' }, { h: 'Tarif / m² / bulan', hEn: 'Rate / m² / month', w: 22, a: 'r' }, { h: 'Per bulan', hEn: 'Per month', w: 26, a: 'r' }],
        baris: [{ c: [{ v: ns, b: true, ...(nama ? { sat: nama } : {}) }, { v: fmt(x.tagih) + ' m²', a: 'r' }, { v: angkaDok(x.h), rp: true, a: 'r' }, { v: angkaDok(x.est), rp: true, a: 'r', b: true }] }, { tot: ['Total sewa per bulan', 'Rp ' + angkaDok(x.est)] }] });
    }
    const lay = st.rows.filter((r, i) => i !== si && r.on && String(r.u || '').trim());
    if (lay.length) {
      blok.push({ jenis: 'jalur', kartu: true, warna: 'biru', teks: 'Layanan tambahan', teksEn: 'Additional services' });
      blok.push({ jenis: 'tabel', kelas: 'isl-kartu isl-kartu--cc isl-kartu--oy isl-kartu--oy3', kolom: [{ h: 'Uraian', hEn: 'Description', w: 52, a: 'l' }, { h: 'Satuan', hEn: 'Unit', w: 20, a: 'l' }, { h: 'Harga', hEn: 'Price', w: 28, a: 'r' }],
        baris: lay.map(r => ({ c: [{ v: r.u, b: true }, [r.s, r.p && r.p !== 'bulanan' && r.p !== 'sekali' ? r.p : ''].filter(Boolean).join(' · ') || '—', bayar(r, jualBaris(st, r, 'open_yard'))] })) });
    }
    const chip = (st.tanpaSewa ? [['Pembayaran', st.pembayaran]] : [['Masa sewa', st.minMasa], ['Deposit jaminan', dep ? `${dep} bulan sewa${x.dep !== null ? ', ' + fmtRp(x.dep) : ''}` : ''], ['Pembayaran', st.pembayaran], ['Minimum luas sewa', x.min ? fmt(x.min) + ' m²' : '']]).filter(z => String(z[1] || '').trim()).map(z => ({ k: z[0], v: String(z[1]) }));
    if (chip.length) blok.push({ jenis: 'chip', baris: chip });
    const kv = [['Nama lokasi', sp.nama], ['Luas lahan total', ada(num(sp.luas)) ? fmt(num(sp.luas)) + ' m²' : ''], ['Permukaan', sp.permukaan], ['Lokasi', [sp.alamat, sp.kota].filter(Boolean).join(', ')], ['Google Maps', sp.maps], ['Koordinat', sp.koord], ...f.map(z => [z.nama, z.detail || 'Tersedia'])].filter(z => String(z[1] || '').trim());
    blok.push({ jenis: 'kv', cap: 'SPESIFIKASI LAHAN', baris: kv });
    if (st.foto.length) blok.push({ jenis: 'galeri', cap: 'GALERI LAHAN', foto: st.foto });
    if (st.citra.length) blok.push({ jenis: 'galeri', cap: 'CITRA SATELIT DAN FOTO UDARA', foto: st.citra });
    return { blok, info: [], catatan: [], lampiran: (st.denah || []).map(z => ({ cap: 'LAMPIRAN: DENAH LAHAN', src: z.src, ket: z.ket || '' })) };
  },
  tnc(st) { const dep = st.tanpaSewa ? 0 : num(st.deposit) || 0; return dep ? [{ judul: 'Ketentuan sewa lahan', items: [`Deposit jaminan sebesar ${dep} bulan sewa wajib dibayar sebelum lahan diserahterimakan.`] }] : []; },
  cek(st) { const g = []; if (!this.baris(st).length) g.push(st.tanpaSewa ? 'Isi harga minimal satu layanan.' : 'Isi harga sewa lahan.'); if (st.spek.maps && !/^https:\/\//i.test(st.spek.maps)) g.push('Link Google Maps harus diawali https://'); return { galat: g, peringatan: !st.spek.nama ? ['Nama lokasi belum diisi.'] : [] }; }
};
LINI.open_yard = { key: 'open_yard', mesin: 'oy', liniKey: 'open_yard', nama: 'Open Yard', judul: 'Penawaran Sewa Lahan Open Yard', ket: 'Satu penawaran untuk satu lokasi. Per m² per bulan, minimum luas dan masa sewa, deposit.', katLini: 'open_yard',
};


/* ============================ MESIN 7: FREIGHT FORWARDING ============================ */
/* Disepakati 31 Des 2026 (docs/kesepakatan/freight-forwarding.md): cakupan menentukan titik rute dan blok biaya; blok/baris bisa diedit. */
const CUR_FF = { IDR: 'Rupiah', USD: 'US Dollar', EUR: 'Euro', SGD: 'Singapore Dollar', CNY: 'Yuan', JPY: 'Yen', AUD: 'Australian Dollar', GBP: 'Pound Sterling', HKD: 'Hong Kong Dollar', MYR: 'Ringgit', THB: 'Baht' };
const WARNA_FF = ['#1E8FC0', '#1E8FC0', '#F89000', '#F89000'];
/* titik: pickup, asal, tujuan, delivery */
const TERM_FF = {
  intl: { EXW: [1, 1, 1, 1], FOB: [0, 1, 1, 1], CIF: [0, 0, 1, 1], DDP: [1, 1, 1, 1], DDU: [1, 1, 1, 1] },
  dom: { 'Door to Door': [1, 1, 1, 1], 'Door to Port': [1, 1, 1, 0], 'Port to Door': [0, 1, 1, 1], 'Port to Port': [0, 1, 1, 0], 'Pickup saja': [1, 0, 0, 0], 'Delivery saja': [0, 0, 0, 1] },
};
const TERM_EKS_FF = { EXW: [1, 1, 1, 0], FOB: [1, 1, 0, 0], CIF: [1, 1, 1, 0], DDP: [1, 1, 1, 1], DDU: [1, 1, 1, 1] };
const KEMAS_FF = { Palet: 'pallets', Karton: 'cartons', Curah: 'bulk', Pcs: 'pcs', Koli: 'packages' };
const TIK_FF = ['pickup', 'pol', 'pod', 'delivery'];
const dua = (id, en) => ({ id, en });
const barisFF = (nama, satuan, p = null, cur = 'IDR') => ({ id: uidF('i'), nama, satuan, p, cur, qty: null, tarif: null, ket: '' });
const blokFF = (judul, def, rows) => ({ id: uidF('k'), judul, def, rows });

const BLOK_LAMA_FF = { 'Impor|FOB': 'AC', 'Impor|CIF': 'C', 'Ekspor|EXW': 'AB', 'Ekspor|FOB': 'B', 'Ekspor|CIF': 'AB' };
/* draf lama (arah/term/items) diubah sekali ke bentuk baru; harga lama = harga disetujui, jadi tarif dibiarkan otomatis */
function normalFF(st) {
  if (st.v2) return st;
  const lama = st.items, info = { pickup: '', pol: '', pod: '', delivery: '', commodity: '', berat: '', volume: '', kontainer: '1 × 20ft', koli: '', kemas: 'Koli', truk: '1 × CDD Long', ...(st.info || {}) };
  if (ada(info.kontainer) && /^\d+$/.test(String(info.kontainer))) info.kontainer = `${info.kontainer} kontainer`;
  Object.assign(st, { v2: true, jenis: 'intl', arah: st.arah || 'Impor', moda: st.moda || (lama ? 'Udara' : 'Laut'), muatan: { Laut: 'FCL', Darat: 'FTL' }, term: { intl: String(st.term || 'EXW'), dom: 'Port to Door' }, titik: null, total: true, info, kurs: st.kurs || {}, susun: {} });
  const legs = st.legs || {};
  if (legs.pickup === 'on' || legs.pickup === 'off' || legs.delivery === 'on' || legs.delivery === 'off') { const t = [...titikFF(st)]; ['pickup', 'delivery'].forEach((k, i) => { if (legs[k] === 'on' || legs[k] === 'off') t[i ? 3 : 0] = legs[k] === 'on' ? 1 : 0; }); st.titik = t; }
  st.bhsUntuk = 'intl';
  if (lama) {
    const def = { A: 0, B: 1, C: 2 }, blok = bawaanFF(st).map(x => ({ ...x, def: null, rows: [] }));
    const tampil = BLOK_LAMA_FF[`${st.arah}|${termFF(st).toUpperCase()}`] || 'ABC';
    const pindah = [...lama, ...katalogLini('freight_forwarding').filter(k => (st.inc || []).includes(k.id)).map(k => ({ blok: k.grup, nama: k.nama, satuan: k.satuan, ...(st.custom || {})[k.id] }))];
    pindah.forEach(it => { const x = blok[def[it.blok]]; if (x && tampil.includes(it.blok) && !(st.off || {})[it.blok]) x.rows.push({ ...barisFF(it.nama, it.satuan || 'Per Shipment'), qty: 1 }); });
    (st.blokX || []).forEach(x => blok.push(blokFF(x.judul, null, (x.rows || []).map(r => ({ ...barisFF(r.n, r.satuan || ''), qty: num(r.qty) || null, tarif: num(r.jual), ket: r.ket || '' })))));
    st.susun[kunciFF(st)] = blok.filter(x => x.rows.length);
  }
  delete st.items; delete st.legs; delete st.inc; delete st.custom; delete st.blokX; delete st.off;
  return st;
}
const tipeFF = st => st.moda === 'Udara' ? 'Udara' : st.muatan[st.moda];
const termFF = st => String(st.term[st.jenis] || '').trim();
const titikFF = st => st.moda === 'Darat' ? [1, 0, 0, 1] : st.titik || (st.jenis === 'intl' && st.arah === 'Ekspor' ? TERM_EKS_FF : TERM_FF[st.jenis])[st.jenis === 'intl' ? termFF(st).toUpperCase() : termFF(st)] || [1, 1, 1, 1];
const kunciFF = st => [st.jenis, st.jenis === 'intl' ? st.arah : '', st.moda, tipeFF(st)].join('|');
/* berat/volume tertagih: LCL per CBM, LTL dan udara per KG */
function tagihFF(st) {
  const kg = num(st.info.berat) || 0, cbm = num(st.info.volume) || 0;
  return { LCL: [Math.max(cbm, kg / 1000), 'CBM'], LTL: [Math.max(kg, cbm * 250), 'KG'], Udara: [Math.max(kg, cbm * 167), 'KG'] }[tipeFF(st)] || null;
}
function blokAktifFF(st) {
  if (st.moda === 'Darat') return [true, true, true];
  const on = titikFF(st), dom = st.jenis === 'dom', eks = st.arah === 'Ekspor';
  return [on[1] && on[2], on[0] || ((dom || eks) && on[1]), on[3] || ((dom || !eks) && on[2])].map(Boolean);
}
/* sisi lokal Indonesia (impor: tujuan, ekspor: asal) selalu rupiah */
const asingFF = (st, def) => st.jenis === 'intl' && def !== (st.arah === 'Impor' ? 2 : 1);
function bawaanFF(st) {
  const tp = tipeFF(st), en = st.jenis === 'intl', udara = st.moda === 'Udara';
  const u = tp === 'FCL' ? 'Per Container' : tp === 'FTL' ? 'Per Trip' : tp === 'LCL' ? 'Per CBM' : 'Per KG', kirim = 'Per Shipment', ikut = tp === 'FCL' ? u : kirim;
  const b = (def, nama, satuan, p) => barisFF(nama, satuan, p, asingFF(st, def) ? 'USD' : 'IDR');
  if (st.moda === 'Darat') return [blokFF(dua('Freight', 'Freight'), 0, [b(0, { auto: 1 }, u)]), blokFF(dua('Biaya asal', 'Origin charges'), 1, [b(1, dua('Tenaga muat', 'Loading labour'), kirim)]), blokFF(dua('Biaya tujuan', 'Destination charges'), 2, [b(2, dua('Tenaga bongkar', 'Unloading labour'), kirim)])];
  if (en) return [blokFF(dua('Freight', 'Freight charge'), 0, [b(0, dua(udara ? 'Air freight' : 'Ocean freight', udara ? 'Air freight' : 'Ocean freight'), u)]),
    blokFF(dua('Biaya lokal asal', 'Origin local charges'), 1, [b(1, dua('Pickup', 'Pickup charge'), tp === 'FCL' ? 'Per Set' : kirim, 0), b(1, dua('THC dan dokumen asal', 'Origin THC and documents'), u, 1)]),
    blokFF(dua('Tujuan, custom clearance dan trucking', 'Destination, customs clearance and trucking'), 2, [b(2, tp === 'FCL' ? dua('Handling kontainer', 'Handling container') : dua('Handling barang', 'Cargo handling'), u, 2),
      b(2, st.arah === 'Impor' ? dua('Deklarasi impor dan biaya DO', 'Import declaration and DO fee') : dua('Biaya DO dan dokumen tujuan', 'Destination documents and DO fee'), kirim, 2), b(2, dua('Delivery', 'Delivery'), ikut, 3)])];
  return [blokFF(dua('Freight', 'Freight'), 0, [b(0, { auto: 1 }, u)]), blokFF(dua('Biaya asal', 'Origin charges'), 1, [b(1, dua('Trucking ke pelabuhan', 'Trucking to port'), ikut, 0), b(1, dua('THC dan dokumen asal', 'Origin THC and documents'), u, 1)]),
    blokFF(dua('Biaya tujuan', 'Destination charges'), 2, [b(2, dua('THC dan dokumen tujuan', 'Destination THC and documents'), u, 2), b(2, dua('Trucking ke penerima', 'Trucking to consignee'), ikut, 3)])];
}
const susunFF = st => st.susun[kunciFF(st)] || (st.susun[kunciFF(st)] = bawaanFF(st));
function namaFF(st, r, en) {
  const n = r.nama;
  if (n && typeof n === 'object') {
    if (!n.auto) return en ? n.en : n.id;
    const i = st.info; return st.moda === 'Darat' ? `Trucking ${tipeFF(st)} ${i.pickup || ''} - ${i.delivery || ''}`.replace(/ - $/, '') : `Freight ${st.moda.toLowerCase()} ${i.pol || ''} - ${i.pod || ''}`.replace(/ - $/, '');
  }
  return String(n || '');
}
const judulFF = (b, en) => b.judul && typeof b.judul === 'object' ? (en ? b.judul.en : b.judul.id) : String(b.judul || '');
const curFF = (st, b, r) => asingFF(st, b.def) ? r.cur || 'IDR' : 'IDR';
/* tarif belum diisi: pakai harga layanan yang sudah disetujui customer (rupiah), kosong bila tidak ada */
function tarifFF(st, b, r) {
  if (r.atCost) return 0;   /* angka lama tetap disimpan, dipakai lagi bila at cost dibatalkan */
  if (ada(r.tarif)) return num(r.tarif) || 0;
  if (curFF(st, b, r) !== 'IDR') return 0;
  const j = QT()._jualSetujui ? QT()._jualSetujui('freight_forwarding', namaFF(st, r, st.jenis === 'intl')) : null;
  return ada(j) ? Math.round(j / 1000) * 1000 : 0;
}
function qtyFF(st, r) {
  if (num(r.qty) > 0) return num(r.qty);
  const t = tagihFF(st); if (t && /CBM|KG/i.test(r.satuan)) return Math.round(t[0] * 100) / 100 || 1;
  const s = /container|kontainer/i.test(r.satuan) ? st.info.kontainer : /trip/i.test(r.satuan) ? st.info.truk : '', m = /^\s*(\d+)/.exec(String(s || ''));
  return m ? Number(m[1]) || 1 : 1;
}
const kursFF = (st, c) => { if (c === 'IDR') return 1; const k = st.kurs[c]; return !k || !num(k.ref) ? 0 : num(k.bumper) ? Math.ceil(num(k.ref) / num(k.bumper)) * num(k.bumper) : num(k.ref); };
/* blok dan baris yang tampil: bawaan mengikuti cakupan titik, tambahan selalu tampil */
function tampilFF(st) {
  const on = titikFF(st), akt = blokAktifFF(st);
  return susunFF(st).map((b, bi) => ({ b, bi, rows: b.rows.map((r, ri) => ({ r, ri })).filter(x => x.r.p === null || x.r.p === undefined || on[x.r.p]) })).filter(x => x.b.def === null || akt[x.b.def]);
}
function hitungFF(st, b, r) {
  const cur = curFF(st, b, r), tarif = tarifFF(st, b, r), qty = qtyFF(st, r), satuanRp = Math.round(tarif * kursFF(st, cur));
  return { cur, tarif, qty, satuanRp, jumlah: Math.round(satuanRp * qty) };
}
const kursTampilFF = st => [...new Set(tampilFF(st).flatMap(x => x.rows.filter(y => !y.r.atCost).map(y => curFF(st, x.b, y.r))))].filter(c => c !== 'IDR');
const kursPakaiFF = st => [...new Set(tampilFF(st).flatMap(x => x.rows.filter(y => tarifFF(st, x.b, y.r) > 0).map(y => curFF(st, x.b, y.r))))].filter(c => c !== 'IDR');
const kemasFF = (st, en) => { const k = String(st.info.kemas || '').trim(), baku = Object.keys(KEMAS_FF).find(x => x.toLowerCase() === k.toLowerCase()); if (baku === 'Curah') return en ? 'Bulk' : 'Curah'; return `${st.info.koli || ''} ${en && baku ? KEMAS_FF[baku] : k.toLowerCase()}`.trim(); };
/* jenis kemasan yang pernah diketik di penawaran lain ikut jadi pilihan */
function daftarKemasFF() {
  const repo = QT()._Repo, lain = repo ? repo.semua().map(q => q.formLini && q.formLini.lini === 'freight_forwarding' && (q.formLini.s.info || {}).kemas).filter(Boolean) : [];
  return [...Object.keys(KEMAS_FF), ...lain].filter((v, i, a) => a.findIndex(x => x.toLowerCase() === v.toLowerCase()) === i).slice(0, 12);
}

const adaAtCostFF = st => tampilFF(st).some(x => x.rows.some(y => y.r.atCost));
const SK_ATCOST_FF = { teks: 'Layanan bertanda “At cost” tidak termasuk dalam total dan ditagih sebesar biaya aktual pihak ketiga sesuai bukti.', en: 'Items marked “At cost” are not included in the total and are billed at actual third-party cost against evidence.' };
/* S&K bawaan ringkas (satu daftar berurutan); teks sendiri dari Pengaturan menggantikannya */
function syaratFF(st) {
  const tp = tipeFF(st), darat = st.moda === 'Darat', udara = st.moda === 'Udara', intl = st.jenis === 'intl', eks = intl && st.arah === 'Ekspor', ddp = intl && termFF(st).toUpperCase() === 'DDP';
  const ff = FL.ffMaster(), top = ff.topHari || 30, x = (id, en) => ({ teks: id, en });
  const reimb = darat ? ['TKBM, tol, parkir, portal, inap truk', 'loading labour, toll, parking, gate fees, truck overnight']
    : udara ? ['biaya bandara dan gudang kargo, DO, dokumen, penumpukan, lembur', 'airport and cargo terminal charges, DO, documentation, storage, overtime']
      : ['THC, biaya pelabuhan/TPS, DO, dokumen, co-loader/CFS, lift on/off, storage, demurrage, detention, jaminan dan perbaikan kontainer, lembur, inap truk', 'THC, port and terminal charges, DO, documentation, co-loader/CFS, lift on/off, storage, demurrage, detention, container deposit and repair, overtime, truck overnight'];
  const pabean = !intl ? null : eks ? x(`Bea keluar${ddp ? '' : ', bea, pajak, dan biaya di negara tujuan'} tidak termasuk${ddp ? '; bea dan pajak DDP ditagih at cost dan dibayar di muka' : ''}; pemeriksaan, karantina, dan denda pabean ditanggung customer.`,
    `Export duty${ddp ? '' : ', destination duties, taxes and charges'} excluded${ddp ? '; DDP duties and taxes are billed at cost in advance' : ''}; inspection, quarantine and customs penalties are for the customer's account.`)
    : x(`${ddp ? 'Term DDP: bea dan pajak impor ditagih at cost dan dibayar di muka' : 'Bea masuk, cukai, dan pajak impor tidak termasuk'}. Jalur kuning atau merah: tarif hanya biaya jasa; biaya tambahan di lapangan (behandle, pemeriksaan, penumpukan, dan lainnya) dikonfirmasi sebelum kegiatan dan ditagih sesuai bukti. SPTNP, denda, dan sanksi ditanggung customer.`,
      `${ddp ? 'DDP import duties and taxes are billed at cost and paid in advance' : 'Import duty, excise and import taxes are excluded'}. Yellow or red lane: our rate covers service fees only; additional on-site costs (behandle, inspection, storage and others) are confirmed before the activity and billed against evidence. Duty reassessment (SPTNP), fines and penalties are for the customer's account.`);
  return [
    x('Tarif belum termasuk PPN dan pajak lain (jasa pengurusan transportasi dengan biaya angkut: PPN 1,1%), dan dapat berubah mengikuti tarif pengangkut atau vendor, BBM, kurs, surcharge, atau kebijakan pemerintah.',
      'Rates exclude VAT and other taxes (freight forwarding including transport charges: 1.1% VAT) and may change with carrier or vendor rates, fuel, exchange rate, surcharges or government policy.'),
    darat ? x('Toleransi muat/bongkar 6 jam; inap truk hari pertama 50%, kedua 75%, ketiga dan seterusnya 100% dari tarif. Muatan overload/ODOL tidak diangkut.', 'Loading and unloading free time is 6 hours; truck overnight is 50% of the rate on day one, 75% on day two and 100% from day three. Overloaded or oversized (ODOL) cargo is not carried.')
      : x(`Berat, volume, dan jumlah mengikuti aktual${tp === 'LCL' || udara ? ' (tarif atas berat tertagih)' : ''}. Pembatalan setelah pemesanan: biaya yang sudah timbul ditagih.`, `Actual weight, volume and quantity apply${tp === 'LCL' || udara ? ' (on chargeable weight)' : ''}. On cancellation after booking, costs incurred are billed.`),
    x(`Biaya pihak ketiga di luar tabel ditagih sebagai reimbursement sesuai bukti, antara lain ${reimb[0]}, dan biaya lain yang timbul.`, `Third-party costs not listed in the table are reimbursed against evidence, including ${reimb[1]} and any other costs incurred.`),
    adaAtCostFF(st) && SK_ATCOST_FF,
    x(`Customer menjamin data, dokumen, dan isi barang benar serta lengkap${intl ? ', dan mengurus izin serta lartas' : ''}. Denda, biaya, dan klaim akibat kesalahan atau keterlambatannya ditanggung customer.`,
      `The customer warrants correct and complete data, documents and cargo descriptions, obtains all permits, ${eks ? 'delivers cargo and documents before closing time' : 'sends documents at least 3 working days before arrival'}, and bears all costs, fines and claims caused by error or delay.`),
    pabean,
    x('Barang berbahaya, mudah rusak, bernilai tinggi, dan hewan hidup tidak diterima tanpa persetujuan tertulis. Pengemasan tanggung jawab customer.', `Dangerous goods, perishables, valuables and live animals need written approval. Packing is the customer's responsibility${udara || darat ? '.' : ', and wood packing must meet ISPM 15.'}`),
    x('Asuransi tidak termasuk, kecuali diminta tertulis. Ganti rugi maksimal Rp10.000 per kg berat kotor atau senilai barang (mana yang lebih rendah), klaim lain maksimal Rp50.000.000; tanpa kerugian tidak langsung.',
      'Insurance is excluded unless requested in writing. Liability is limited to the lower of IDR 10,000 per kg gross weight or cargo value, other claims to IDR 50,000,000; no indirect loss.'),
    x('Jadwal bersifat perkiraan; ISL tidak bertanggung jawab atas keterlambatan pengangkut, pelabuhan, instansi, cuaca, atau keadaan kahar.', 'Schedules are estimates; ISL is not liable for delay by carriers, ports, authorities, weather or force majeure.'),
    x('Klaim tertulis paling lambat 7 hari setelah barang diterima, gugatan 1 tahun. Berlaku STC ALFI/ILFA dan hukum Indonesia (BANI/Jakarta). Persetujuan penawaran berarti menyetujui seluruh ketentuan ini.',
      'Claims in writing within 7 days of delivery, suits within 1 year. ALFI/ILFA STC and Indonesian law apply (BANI/Jakarta). Accepting this quotation means accepting these terms.'),
    x(`Pembayaran jasa TOP ${top} hari dan reimbursement 7 hari kerja sejak dokumen diterima. Terlambat dikenakan denda 2% per bulan; tagihan tidak boleh dipotong klaim, dan ISL berhak menahan barang atau dokumen sampai lunas.`,
      `Service invoices are due in ${top} days and reimbursements in 7 working days from receipt of documents. Late payment bears 2% per month; no set-off for claims, and ISL may retain cargo or documents until paid.`),
    x('Pembayaran hanya melalui transfer ke Bank Mandiri, No. Rekening 120-001117384-1 a.n. PT Indo Sukses Logistik.', 'Payment is made only by transfer to Bank Mandiri, Account No. 120-001117384-1, in the name of PT Indo Sukses Logistik.'),
  ].filter(Boolean);
}
const skKunciFF = st => st.jenis === 'dom' ? 'dom' : st.arah === 'Ekspor' ? 'ekspor' : 'impor';

/* angka lama tidak berlaku di mata uang baru, jadi tarif dikosongkan */
function gantiCurFF(st, r, kode) {
  const c = String(kode || '').trim().toUpperCase(); if (!/^[A-Z]{3}$/.test(c)) return false;
  if (c !== (r.cur || 'IDR')) { r.cur = c; r.tarif = 0; if (c !== 'IDR' && !st.kurs[c]) st.kurs[c] = { ref: '' }; }
  return true;
}
MESIN.ff = {
  awal() { return { v2: true, jenis: 'intl', arah: 'Impor', moda: 'Laut', muatan: { Laut: 'FCL', Darat: 'FTL' }, term: { intl: 'EXW', dom: 'Port to Door' }, titik: null, total: true, info: { pickup: '', pol: '', pod: '', delivery: '', commodity: '', berat: '', volume: '', kontainer: '1 × 20ft', koli: '', kemas: 'Koli', truk: '1 × CDD Long' }, kurs: {}, susun: {} }; },
  labelBlok() { return null; },
  html(st) {
    normalFF(st);
    const intl = st.jenis === 'intl', darat = st.moda === 'Darat', udara = st.moda === 'Udara', tp = tipeFF(st), on = titikFF(st), i = st.info, t = tagihFF(st);
    const pil = (label, path, opsi, v) => `<label class="fl-f"><span>${label}</span>${pilihan(path, opsi, v)}</label>`;
    const terms = Object.keys(TERM_FF[st.jenis]), baku = terms.find(k => k.toUpperCase() === termFF(st).toUpperCase());
    /* cakupan intl diberi keterangan titik awal sampai akhir, supaya tidak perlu hafal Incoterm */
    const ujung = k => { const d = (st.arah === 'Ekspor' ? TERM_EKS_FF : TERM_FF.intl)[k], n = ['pickup', udara ? 'bandara asal' : 'pelabuhan asal', udara ? 'bandara tujuan' : 'pelabuhan tujuan', 'delivery'].filter((_, x) => d[x]); return `${k} · ${n[0]} sampai ${n[n.length - 1]}`; };
    const nama = [darat ? 'Lokasi muat' : 'Pickup', udara ? 'Bandara asal' : 'Pelabuhan asal', udara ? 'Bandara tujuan' : 'Pelabuhan tujuan', darat ? 'Lokasi bongkar' : 'Delivery'];
    const isi = (label, path, v, ph = '', extra = '') => `<label class="fl-f"><span>${label}</span>${inpTeks(path, v, ph, extra)}</label>`;
    const angka = (label, path, v, ph = '0') => `<label class="fl-f"><span>${label}</span>${inpAngka(path, v, ph, 'data-asing')}</label>`;
    const kurs = intl ? kursTampilFF(st) : [];
    const rute = `<div class="ff-rute">${nama.map((n, k) => darat && (k === 1 || k === 2) ? '' : `<div class="ff-pt${on[k] ? '' : ' is-off'}" style="--c:${WARNA_FF[k]}"><i></i><div class="fl-f"><span>${n}</span>${on[k]
      ? `<div class="ff-ubah">${inpTeks(`info.${TIK_FF[k]}`, i[TIK_FF[k]], n, `aria-label="${n}"`)}${darat ? '' : `<button type="button" class="fl-x" data-fla="ff-titik" data-flx="${k}" aria-label="Keluarkan ${n}">×</button>`}</div>`
      : `<button type="button" class="fl-tambah" data-fla="ff-titik" data-flx="${k}">Tidak termasuk · + Tambah</button>`}</div></div>`).join('')}</div>`;
    const muat = `<div class="fl-grid2">${isi('Komoditas', 'info.commodity', i.commodity, 'Jenis barang')}${tp === 'FCL' ? isi('Kontainer', 'info.kontainer', i.kontainer, '1 × 20ft') : tp === 'FTL' ? isi('Jenis dan jumlah truk', 'info.truk', i.truk, '1 × CDD Long')
      : `${angka('Jumlah kemasan', 'info.koli', i.koli)}<div class="fl-f ff-kombo"><span>Jenis kemasan</span>${inpTeks('info.kemas', i.kemas, 'Ketik atau pilih', 'maxlength="30" aria-label="Jenis kemasan"')}<div class="ff-saran">${daftarKemasFF().map(k => `<button type="button" data-fla="ff-kemas" data-flx="${esc(k)}" data-no-i18n>${esc(k)}</button>`).join('')}</div></div>`}
      ${angka('Berat (KG)', 'info.berat', i.berat)}${angka('Volume (CBM)', 'info.volume', i.volume)}</div><div class="fl-mut" data-flo>${t ? `Dihitung: ${fmt(t[0])} ${t[1]} (terbesar antara berat dan volume)` : ''}</div>`;
    const kat = katalogLini('freight_forwarding'), k = kunciFF(st);
    const menu = isiMenu => `<details class="ff-menu"><summary aria-label="Menu">⋯</summary><div>${isiMenu}</div></details>`;
    const butir = (aksi, x, label) => `<button type="button" data-fla="${aksi}" data-flx="${esc(x)}">${label}</button>`;
    const baris = (x, y) => {
      const b = x.b, r = y.r, p = `susun.${k}.${x.bi}.rows.${y.ri}`, h = hitungFF(st, b, r), nm = namaFF(st, r, intl), di = kat.find(z => normT(z.nama) === normT(nm));
      const id = `${x.bi}.${y.ri}`, ket = ada(r.ket) || r.pakaiKet;
      return `<div class="ff-baris"><div class="ff-ubah"><input data-fl="${esc(p)}.nama" value="${esc(nm)}" placeholder="Nama layanan" aria-label="Nama layanan" autocomplete="off" list="ff-dl-kat">${menu(`${ket ? '' : butir('ff-ket', id, 'Tambah keterangan')}${bisaKatalog() && nm && !di ? butir('ff-simpan-item', id, 'Simpan ke katalog') : ''}${butir('ff-atcost', id, r.atCost ? 'Isi tarif' : 'Jadikan at cost')}${butir('ff-hapus', id, 'Hapus baris')}${di && katalogHapusBoleh() ? butir('kat-hapus', di.id, 'Hapus dari katalog') : ''}`)}</div>
        ${r.atCost ? `<div class="ff-isi is-atcost"><div class="ff-atcost"><span class="fl-badge">At cost</span><span class="fl-mut">Tanpa nominal, ditagih sesuai bukti</span></div><label class="fl-f"><span>Satuan</span>${inpTeks(`${p}.satuan`, r.satuan, 'Per Shipment', 'list="ff-dl-sat"')}</label></div>` : `<div class="ff-isi${asingFF(st, b.def) ? ' is-asing' : ''}">${asingFF(st, b.def) ? `<div class="fl-f ff-kombo"><span>Mata uang</span><input data-ffcur="${x.bi}.${y.ri}" value="${esc(h.cur)}" maxlength="3" autocomplete="off" placeholder="Ketik atau pilih" aria-label="Mata uang"><div class="ff-saran">${Object.entries(CUR_FF).map(([c, n]) => `<button type="button" data-fla="ff-cur" data-flx="${x.bi}.${y.ri}.${c}" data-no-i18n>${c} · ${n}</button>`).join('')}</div></div>` : ''}<label class="fl-f"><span>Tarif (${h.cur === 'IDR' ? 'Rp' : h.cur})</span>${inpAngka(`${p}.tarif`, h.tarif || '', '0', h.cur === 'IDR' ? '' : 'data-asing')}</label>
          <label class="fl-f"><span>Satuan</span>${inpTeks(`${p}.satuan`, r.satuan, 'Per Shipment', 'list="ff-dl-sat"')}</label><label class="fl-f"><span>Qty</span>${inpAngka(`${p}.qty`, num(r.qty) || '', fmt(qtyFF(st, { ...r, qty: null })), 'data-asing')}</label></div>
        ${h.cur === 'IDR' ? '' : `<div class="fl-mut" data-flo>${kursFF(st, h.cur) ? `Setara ${fmtRp(h.satuanRp)} (1 ${h.cur} = ${fmtRp(kursFF(st, h.cur))})` : `Isi kurs ${h.cur} di kartu Kurs`}</div>`}`}
        ${ket ? inpTeks(`${p}.ket`, r.ket, 'Keterangan (opsional)', 'aria-label="Keterangan"') : ''}</div>`;
    };
    const biaya = tampilFF(st).map((x, n) => `<div class="ff-blok"><div class="ff-ubah"><b>${String.fromCharCode(65 + n)}</b><input data-fl="susun.${esc(k)}.${x.bi}.judul" value="${esc(judulFF(x.b, intl))}" placeholder="Judul blok" aria-label="Judul blok" autocomplete="off">${menu(butir('ff-blok-hapus', x.bi, 'Hapus blok'))}</div>
      ${x.rows.map(y => baris(x, y)).join('')}<button type="button" class="ff-link ff-link--tambah" data-fla="ff-baris" data-flx="${x.bi}">+ Tambah baris</button></div>`).join('');
    const ff = FL.ffMaster(), sk = ff.sk2 || {};
    const skIsi = (label, key) => `<label class="fl-f"><span>${label} (satu butir per baris; kosong = otomatis)</span><textarea data-ffm="${key}" rows="4">${esc((sk[key] || []).join('\n'))}</textarea></label>`;
    return `<div class="fl-kartu"><div class="fl-sub-h">Jenis penawaran</div><div class="ff-pilih">
        ${pil('Jenis', 'jenis', [['intl', 'Internasional'], ['dom', 'Domestik']], st.jenis)}${intl ? pil('Arah', 'arah', ['Impor', 'Ekspor'], st.arah) : ''}${pil('Moda', 'moda', intl ? ['Laut', 'Udara'] : ['Laut', 'Udara', 'Darat'], st.moda)}
        ${udara ? '' : pil('Jenis muatan', `muatan.${st.moda}`, darat ? ['FTL', 'LTL'] : ['FCL', 'LCL'], tp)}</div>
        ${darat ? '' : pil('Cakupan layanan', `term.${st.jenis}`, [...terms.map(k => [k, intl ? ujung(k) : k]), ...(intl ? [['__', 'Term lain']] : [])], baku || '__')}
        ${intl && !baku ? inpTeks('term.intl', st.term.intl, 'Term lain, misalnya FCA', 'aria-label="Term lain"') : ''}</div>
      <div class="fl-kartu"><div class="fl-sub-h">Rute <span class="fl-opsi">${st.titik ? 'diubah manual' : 'terisi dari cakupan'}</span></div>${rute}</div>
      <div class="fl-kartu"><div class="fl-sub-h">Rincian muatan <span class="fl-opsi">${tp}</span></div>${muat}</div>
      ${kurs.length ? `<div class="fl-kartu"><div class="fl-sub-h">Kurs <span class="fl-opsi">rupiah per 1 satuan</span></div><div class="fl-grid2">${kurs.map(c => angka(`1 ${c} = Rp`, `kurs.${c}.ref`, (st.kurs[c] || {}).ref, 'isi kurs')).join('')}</div><div class="fl-mut">Kurs ini tercetak di penawaran.</div></div>` : ''}
      <div class="fl-kartu"><div class="fl-baris-tombol" style="justify-content:space-between"><div class="fl-sub-h" style="margin:0">Biaya</div><button type="button" class="ff-link" data-fla="ff-bawaan">Kembalikan bawaan</button></div>
        ${biaya}<button type="button" class="fl-tambah" data-fla="ff-blok">+ Tambah blok biaya</button>${datalist('ff-dl-sat', ['Per Shipment', 'Per Container', 'Per Set', 'Per Trip', 'Per CBM', 'Per KG', 'Per Document'])}${datalist('ff-dl-kat', kat.map(z => z.nama))}
        <label class="fl-cek"><input type="checkbox" data-fla="ff-total" ${st.total ? 'checked' : ''}> Total dan subtotal tampil di PDF</label></div>
      <details class="fl-kartu"><summary class="fl-sub-h">Template S&amp;K Freight Forwarding (master)</summary>
        <div class="fl-grid2"><label class="fl-f"><span>Masa berlaku default (hari)</span><input data-ffm="masaBerlakuHari" inputmode="numeric" value="${esc(ff.masaBerlakuHari)}"></label><label class="fl-f"><span>TOP default (hari)</span><input data-ffm="topHari" inputmode="numeric" value="${esc(ff.topHari)}"></label></div>
        ${skIsi('S&amp;K impor', 'impor')}${skIsi('S&amp;K ekspor', 'ekspor')}${skIsi('S&amp;K domestik', 'dom')}
        ${bisaEdit() ? '<button type="button" class="mr-btn mr-btn--kecil" data-fla="ff-simpan-sk">Simpan template S&amp;K FF</button>' : ''}<div class="fl-mut">Berlaku untuk penawaran berikutnya. Penawaran yang sudah terbit tidak berubah.</div></details>`;
  },
  aksi(a, x, st, cfg, root) {
    const blok = susunFF(st), [bi, ri] = String(x).split('.').map(Number);
    if (a === 'ff-atcost') { const r = blok[bi].rows[ri]; r.atCost = !r.atCost; return true; }
    if (a === 'ff-ket') { blok[bi].rows[ri].pakaiKet = true; return true; }
    if (a === 'ff-titik') { const t = [...titikFF(st)]; t[+x] = t[+x] ? 0 : 1; if (t.includes(1)) st.titik = t; return true; }
    if (a === 'ff-kemas') { st.info.kemas = String(x); if (document.activeElement) document.activeElement.blur(); return true; }
    if (a === 'ff-cur') { const r = blok[bi].rows[ri]; return !!r && gantiCurFF(st, r, String(x).split('.')[2]); }
    if (a === 'ff-baris') { blok[+x].rows.push(barisFF('', 'Per Shipment')); return true; }
    if (a === 'ff-hapus') { blok[bi].rows.splice(ri, 1); return true; }
    if (a === 'ff-blok') { blok.push(blokFF(st.jenis === 'intl' ? 'Additional services' : 'Layanan tambahan', null, [barisFF('', 'Per Shipment')])); return true; }
    if (a === 'ff-blok-hapus') { blok.splice(+x, 1); return true; }
    if (a === 'ff-bawaan') { delete st.susun[kunciFF(st)]; return true; }
    if (a === 'ff-total') { st.total = !st.total; return true; }
    if (a === 'ff-simpan-sk') { simpanSkFF(root); return false; }
    return false;
  },
  ubah(path, st) {
    if (/^(jenis|arah|moda|muatan\.|term\.)/.test(path)) {
      st.titik = null; if (st.jenis === 'intl' && st.moda === 'Darat') st.moda = 'Laut'; if (st.term.intl === '__') st.term.intl = '';
      return false;
    }
    const m = /^susun\.([^.]+)\.(\d+)\.rows\.(\d+)\.(\w+)$/.exec(path); if (!m) return false;
    const r = st.susun[m[1]][+m[2]].rows[+m[3]];
    if (m[4] === 'nama') { const k = katalogLini('freight_forwarding').find(z => normT(z.nama) === normT(r.nama)); if (k) { r.satuan = k.satuan || r.satuan; if (k.cur) gantiCurFF(st, r, k.cur); return true; } }
    return false;
  },
  katItem(cfg, grup, v) { if (!v.nama) throw new Error('Nama item wajib diisi.'); return { grup, nama: v.nama, satuan: v.satuan || 'Per Shipment', cur: v.cur || 'IDR', label: v.nama }; },
  baris(st) {
    normalFF(st); const en = st.jenis === 'intl';
    return tampilFF(st).flatMap(x => x.rows.map(y => ({ r: y.r, h: hitungFF(st, x.b, y.r) })).filter(z => z.h.jumlah > 0).map(({ r, h }) => ({ item: namaFF(st, r, en), satuan: r.satuan, qty: h.qty, jual: h.satuanRp, modal: null, desk: `${h.cur} ${fmt(h.tarif)} × ${fmt(h.qty)}`, bagian: judulFF(x.b, en) })));
  },
  /* bahasa dokumen mengikuti pilihan quotation (bawaan: internasional English) */
  dok(st, cfg, bahasa) {
    normalFF(st);
    const en = bahasa ? bahasa === 'en' : st.jenis === 'intl', L = (a, b) => en ? b : a, on = titikFF(st), i = st.info, darat = st.moda === 'Darat', udara = st.moda === 'Udara', tp = tipeFF(st);
    const nama = [darat ? L('Lokasi muat', 'Loading point') : 'Pickup', udara ? L('Bandara asal', 'Airport of loading') : L('Pelabuhan asal', 'Port of loading'), udara ? L('Bandara tujuan', 'Airport of discharge') : L('Pelabuhan tujuan', 'Port of discharge'), darat ? L('Lokasi bongkar', 'Unloading point') : 'Delivery'];
    const titik = (darat ? [0, 3] : [0, 1, 2, 3]).map(k => ({ l: nama[k], v: on[k] ? i[TIK_FF[k]] || '—' : L('Tidak termasuk', 'Not included'), on: !!on[k], w: WARNA_FF[k] }));
    const modaT = st.jenis === 'intl' ? `${udara ? L('Freight udara', 'Air freight') : L('Freight laut', 'Sea freight') + ' · ' + tp} · ${st.arah === 'Impor' ? L('Impor', 'Import') : L('Ekspor', 'Export')}` : `${L(st.moda, { Laut: 'Sea', Udara: 'Air', Darat: 'Road' }[st.moda])}${udara ? '' : ' · ' + tp} · ${L('Domestik', 'Domestic')}`;
    const berat = [num(i.berat) ? `${fmt(num(i.berat))} KG` : '', num(i.volume) ? `${fmt(num(i.volume))} CBM` : ''].filter(Boolean).join(' · ') || '—';
    const unit = tp === 'FCL' ? [L('Kontainer', 'Container'), i.kontainer] : tp === 'FTL' ? [L('Armada', 'Truck'), i.truk] : [L('Kemasan', 'Packing'), kemasFF(st, en)];
    const rinci = [{ l: L('Layanan', 'Service'), v: darat ? 'Door to Door' : termFF(st), kecil: modaT, term: true }, { l: L('Komoditas', 'Commodity'), v: i.commodity || '—' }, { l: L('Berat / volume', 'Weight / volume'), v: berat }, { l: unit[0], v: unit[1] || '—' }];
    const kolom = [['No', 'c', 5], [L('Komponen biaya', 'Cost component'), 'l', 30], [L('Tarif', 'Rate'), 'r', 18], [L('Basis', 'Basis'), 'l', 16], ['Qty', 'c', 9], [L('Jumlah (Rp)', 'Amount (IDR)'), 'r', 22]].map(([h, a, w]) => ({ h, a, w }));
    const blok = []; let no = 0, total = 0;
    tampilFF(st).forEach(x => {
      const isi = x.rows.map(y => ({ r: y.r, h: hitungFF(st, x.b, y.r) })).filter(z => z.h.jumlah > 0 || (z.r.atCost && namaFF(st, z.r, en))); if (!isi.length) return;
      const huruf = String.fromCharCode(65 + blok.length), sub = isi.reduce((s, z) => s + z.h.jumlah, 0); total += sub;
      blok.push({ jenis: 'tabel', ff: true, kelas: 'isl-trl', cap: `${huruf}. ${judulFF(x.b, en)}`, jumlah: st.total && sub ? angkaDok(sub) : '', kolom,
        baris: [...isi.map(({ r, h }) => ({ c: [String(++no), r.ket ? `${namaFF(st, r, en)} (${r.ket})` : namaFF(st, r, en), r.atCost ? 'At cost' : `${h.cur === 'IDR' ? 'Rp' : h.cur} ${fmt(h.tarif)}`, r.satuan || '—', r.atCost ? '—' : fmt(h.qty), r.atCost ? '—' : angkaDok(h.jumlah)] })), ...(st.total && sub ? [{ sub: [`Subtotal ${huruf}`, angkaDok(sub)] }] : [])] });
    });
    if (total && st.total) blok[blok.length - 1].baris.push({ tot: [L('TOTAL BIAYA PENGIRIMAN', 'TOTAL SHIPPING COST'), angkaDok(total)] });
    const kurs = kursPakaiFF(st).filter(c => kursFF(st, c));
    /* kurs wajib tertera setiap ada mata uang asing (pemilik, 31 Des 2026) */
    const teksKurs = kurs.length ? `${L('Kurs yang dipakai', 'Exchange rate applied')}: ${kurs.map(c => `1 ${c} = Rp ${fmt(kursFF(st, c), 2)}`).join(' · ')}. ${L('Nilai rupiah dihitung dengan kurs ini.', 'Rupiah amounts are calculated at this rate.')}` : '';
    return { blok, ffInfo: { titik, rinci, kurs: teksKurs }, info: rinci.map(r => [r.l, r.v]).concat(titik.map(t => [t.l, t.v])), catatan: teksKurs ? [teksKurs] : [] };
  },
  tncGanti(st) {
    normalFF(st);
    const sendiri = ((FL.ffMaster().sk2 || {})[skKunciFF(st)] || []);
    const items = sendiri.length ? [...sendiri.map(t => ({ teks: t, en: t })), ...(adaAtCostFF(st) ? [SK_ATCOST_FF] : [])] : syaratFF(st);
    return Object.assign([{ judul: '', items }], { tanpaUmum: true });
  },
  cek(st) {
    normalFF(st); const g = [], pk = [];
    if (!this.baris(st).length) g.push('Isi tarif minimal satu layanan.');
    kursPakaiFF(st).forEach(c => { if (!kursFF(st, c)) g.push(`Isi kurs ${c} di kartu Kurs.`); });
    const on = titikFF(st); if (TIK_FF.some((k, n) => on[n] && !String(st.info[k] || '').trim())) pk.push('Rute belum lengkap.');
    return { galat: g, peringatan: pk };
  }
};
async function simpanSkFF(root) {
  const p = PENG(), repo = QT()._Repo; if (!p || !repo) return toast('Pengaturan belum siap.', 'bahaya');
  const v = k => { const el = root.querySelector(`[data-ffm="${k}"]`); return el ? el.value : ''; }, lama = clone(p.ffMaster || FL.FF_AWAL);
  p.ffMaster = { ...lama, masaBerlakuHari: num(v('masaBerlakuHari')) || 5, topHari: num(v('topHari')) || 30, sk2: { impor: satuDua(v('impor')), ekspor: satuDua(v('ekspor')), dom: satuDua(v('dom')) } };
  try { await repo.simpanPengaturan(p); toast('Template S&amp;K Freight Forwarding tersimpan dan terverifikasi.'); }
  catch (er) { p.ffMaster = lama; toast(`<b>GAGAL menyimpan.</b> ${esc(er.message)}`, 'bahaya'); }
}
LINI.freight_forwarding = { key: 'freight_forwarding', mesin: 'ff', liniKey: 'freight_forwarding', nama: 'Freight Forwarding', judul: 'Penawaran Freight Forwarding', ket: 'Internasional atau domestik; laut, udara, atau darat. Cakupan menentukan rute dan blok biaya; kurs per penawaran.', tipe: 'project',
};



/* ============================ BLOK TAMBAHAN (T-01) DAN HAPUS BLOK (T-02) ============================ */
/* st.blokX = [{ id, judul, rows: [{ id, n, satuan, qty, modal, jual, ket, _cid }] }]  berlaku untuk semua lini.
   st.off = { <kunci blok>: true }  blok bawaan yang disembunyikan (tidak tampil di formulir dan PDF), dipulihkan lewat chip. */
const barisX = () => ({ id: uidF('x'), n: '', satuan: '', qty: 1, modal: null, jual: null, ket: '' });
const blokXAda = st => Array.isArray(st.blokX) ? st.blokX : [];
const barisXValid = r => String(r.n || '').trim() && ada(num(r.jual)) && num(r.jual) > 0;
const blokXRows = st => blokXAda(st).flatMap(b => (b.rows || []).filter(barisXValid).map(r => ({ b, r })));
const refKatalog = (lini, nama) => { const n = normT(nama); return n ? katalogLini(lini, 'tambahan').find(c => normT(c.n) === n) : null; };
/* formulir centang: blok digambar satu per satu (satu = id) di sela blok bawaan; tanpa satu hanya daftar saran nama */
function htmlBlokX(st, cfg, satu) {
  const ed = bisaEdit(), int = lihatInt(), lini = cfg.katLini || cfg.key, X = blokXAda(st), dl = katalogLini(lini, 'tambahan');
  let h = !satu && dl.length ? datalist('fl-dl-bx', dl.map(c => c.n)) : '';
  const depo = !!cfg.centang, gd = cfg.mesin === 'gudang' || depo;
  X.forEach((b, bi) => {
    if (depo && b.id !== satu) return;
    const gsr = depo ? 'blok' : 'bx', gi = depo ? cfg.bagian.length + bi : bi;
    const kol = gd ? b.kol || [] : [], jd = (gd && b.hd) || {};   /* judul dan kolom tambahan: Gudang dan Depo */
    const judulKol = !gd || !ed ? '' : `<div class="fl-bx__kol"><span class="fl-mut">Judul kolom</span>${inpTeks(`blokX.${bi}.hd.n`, jd.n, 'Layanan', 'aria-label="Judul kolom layanan"')}${kol.map((k, j) => `<span class="fl-bx__kx">${inpTeks(`blokX.${bi}.kol.${j}.h`, k.h, 'Kolom baru', 'aria-label="Judul kolom tambahan"')}<button type="button" class="fl-x" data-fla="bx-kol-hapus" data-flx="${bi}.${j}" aria-label="Hapus kolom" title="Hapus kolom">×</button></span>`).join('')}${inpTeks(`blokX.${bi}.hd.q`, jd.q, 'Qty', 'aria-label="Judul kolom qty"')}${inpTeks(`blokX.${bi}.hd.t`, jd.t, 'Tarif (Rp)', 'aria-label="Judul kolom tarif"')}${kol.length < 2 ? `<button type="button" class="fl-tambah fl-tambah--kecil" data-fla="bx-kol" data-flx="${bi}">+ Tambah kolom</button>` : ''}</div>`;
    h += `<div class="fl-bx" data-gsr="${gsr}" data-gi="${gi}"${kol.length ? ` style="--fx:repeat(${kol.length},minmax(90px,1fr))"` : ''}><div class="fl-bx__h">${ed && depo ? peganganGeser('blok', gi, `blok ${b.judul}`) : ''}${ed ? inpTeks(`blokX.${bi}.judul`, b.judul, 'Nama blok', 'class="fl-u" aria-label="Nama blok"') : `<b>${esc(b.judul)}</b>`}${ed ? `<button type="button" class="fl-x fl-x--teks" data-fla="bx-hapus" data-flx="${bi}" title="Hapus blok ini beserta barisnya">Hapus blok</button>` : ''}</div>${judulKol}
      <div class="fl-bx__tbl"><div class="fl-bx__hd"><span>Layanan</span>${kol.map(k => `<span>${esc(k.h || 'Kolom baru')}</span>`).join('')}<span>Satuan</span><span class="r">Qty</span>${int ? '<span class="r">Modal</span>' : ''}<span class="r">Harga jual</span><span>Keterangan</span><span></span></div>`;
    (b.rows || []).forEach((r, ri) => {
      const p = `blokX.${bi}.rows.${ri}`, ref = refKatalog(lini, r.n), pakaiRef = ref && ((ada(ref.jual) && num(ref.jual) !== num(r.jual)) || (ada(ref.modal) && num(ref.modal) !== num(r.modal)));
      h += `<div class="fl-bx__r" data-gsr="bxr" data-gi="${ri}"><label class="fl-bx__c" data-l="Layanan">${inpTeks(`${p}.n`, r.n, 'Nama layanan', 'list="fl-dl-bx"')}</label>${kol.map(k => `<label class="fl-bx__c" data-l="${esc(k.h || 'Kolom baru')}">${inpTeks(`${p}.x.${k.id}`, (r.x || {})[k.id], 'Opsional')}</label>`).join('')}<label class="fl-bx__c" data-l="Satuan">${inpTeks(`${p}.satuan`, r.satuan, 'per kontainer')}</label>
        <label class="fl-bx__c" data-l="Qty">${inpAngka(`${p}.qty`, r.qty, '1')}</label>${int ? `<label class="fl-bx__c" data-l="Modal">${inpAngka(`${p}.modal`, r.modal, 'opsional')}</label>` : ''}<label class="fl-bx__c" data-l="Harga jual">${inpAngka(`${p}.jual`, r.jual, '0')}</label>
        <label class="fl-bx__c" data-l="Keterangan">${inpTeks(`${p}.ket`, r.ket, 'Opsional')}</label>
        <span class="fl-bx__a">${ed ? `${depo && b.rows.length > 1 ? peganganGeser('bxr', `${bi}.${ri}`, `layanan ${r.n || ''}`) : ''}${bisaKatalog() ? `<button type="button" class="fl-ikon" data-fla="bx-simpan" data-flx="${bi}.${ri}" title="Simpan ke katalog: jadi referensi tarif untuk item yang sama di penawaran berikutnya" aria-label="Simpan item ke katalog">${IKON_SIMPAN}</button>` : ''}<button type="button" class="fl-x" data-fla="bx-baris-hapus" data-flx="${bi}.${ri}" aria-label="Hapus baris" title="Hapus baris">×</button>` : ''}</span>
        <div class="fl-bx__ref" data-flo ${ref ? '' : 'hidden'}>${ref ? `Tersimpan di katalog: ${ada(ref.jual) ? 'jual ' + fmtRp(ref.jual) : ''}${ada(ref.modal) ? ' · modal ' + fmtRp(ref.modal) : ''}${ref.satuan ? ' · ' + esc(ref.satuan) : ''}${pakaiRef ? ` <button type="button" class="fl-tuju" data-fla="bx-ref" data-flx="${bi}.${ri}|${esc(ref.id)}">Pakai referensi ini</button>` : ' (sama dengan isian)'}` : ''}</div></div>`;
    });
    h += `</div>${ed ? `<div><button type="button" class="fl-tambah fl-tambah--kecil" data-fla="bx-baris" data-flx="${bi}">+ Tambah baris</button></div>` : ''}</div>`;
  });
  return h;
}
const IKON_SIMPAN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/></svg>';
/* kunci blok bawaan yang sedang disembunyikan -> chip pemulihan. M.labelBlok(cfg, kunci) menamai blok; mesin tanpa labelBlok tidak mendukung hapus blok. */
function htmlBlokOff(st, cfg, M) {
  const k = Object.keys(st.off || {}).filter(x => st.off[x]); if (!k.length || !M.labelBlok) return '';
  return `<div class="fl-off"><span class="fl-mut">Blok disembunyikan (tidak masuk PDF):</span>${k.map(x => `<button type="button" class="fl-chipbtn" data-fla="bag-pulih" data-flx="${esc(x)}">${esc(M.labelBlok(cfg, x) || x)} ↺ tampilkan</button>`).join('')}</div>`;
}
function htmlBlokBawah(st, cfg, M) {
  return htmlBlokOff(st, cfg, M) + htmlBlokX(st, cfg) + (bisaEdit() && !(cfg.mesin === 'plb' && st.ver === 4) /* PLB ver 4 punya tombol bloknya sendiri */ ? `<div class="fl-baris-tombol"><button type="button" class="mr-btn mr-btn--kecil" data-fla="bx-tambah-blok">+ Tambah blok</button><span class="fl-mut">Blok baru berisi baris layanan sendiri dan ikut masuk PDF.</span></div>` : '');
}
const IKON_TUTUP = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const tombolHapusBlok = (kunci, M) => (bisaEdit() && M.labelBlok) ? `<button type="button" class="fl-x" data-fla="bag-hapus" data-flx="${esc(kunci)}" aria-label="Hapus blok" title="Hapus blok: disembunyikan dari formulir dan PDF">${IKON_TUTUP}</button>` : '';
/* Blok manual meniru gaya blok template lininya (tpl = blok dok template): lencana/huruf lanjutan (B, C, ...), kartu ringan bila template kartu, kelas tabel yang sama. Isi data tidak diubah. */
const hurufDok = b => b.huruf || ((/^([A-Z])\.\s/.exec(String(b.cap || '')) || [])[1]) || '';
function dokBlokX(st, tpl = [], gd = false) {
  const tb = tpl.filter(b => b.jenis === 'tabel'), pita = tpl.filter(b => b.jenis === 'rt' || b.jenis === 'mx'), hs = [...tb.map(hurufDok), ...pita.flatMap(b => (b.baris || []).filter(r => r.p && r.h).map(r => String(r.h).trim()[0]))].filter(Boolean), pakaiH = hs.length > 0;
  let n = pakaiH ? Math.max(...hs.map(h => h.charCodeAt(0) - 64)) : 0;
  const kt = tb.map(b => b.kelas || '').find(k => /\bisl-kartu\b/.test(k)) || '', kelasT = (tb[0] && tb[0].kelas) || '';
  const gaya = gd || /--dst|--dp\b/.test(kt) || /\bdz\b/.test(kelasT) ? { kelas: `isl-kartu isl-kartu--dst${gd ? ' isl-kartu--gd' : ''}` } : (/--cc/.test(kt) || pita.length) ? { kelas: 'isl-kartu isl-kartu--cc' } : /--dep/.test(kt) ? { kelas: 'isl-kartu isl-kartu--dep', q2: true, headSendiri: true } : null;
  return blokXAda(st).map(b => ({ b, rows: (b.rows || []).filter(barisXValid) })).filter(x => x.rows.length).map(({ b, rows }) => {
    const judul = String(b.judul || 'Layanan tambahan').trim(), h = pakaiH ? String.fromCharCode(65 + (n++ % 26)) : '', qty = r => fmt(ada(num(r.qty)) ? num(r.qty) : 1);
    const jd = b.hd || {}, isi = (r, k) => String((r.x || {})[k.id] || '').trim(), kol = (b.kol || []).filter(k => rows.some(r => isi(r, k)));
    const kepala = (v, h, hEn) => String(v || '').trim() ? { h: String(v).trim() } : { h, ...(hEn ? { hEn } : {}) };
    if (gd) {
      return { jenis: 'tabel', ...gaya, ...(h ? { huruf: h } : {}), cap: pakaiH ? tanpaHuruf(judul) : judul,
        kolom: [{ ...kepala(jd.n, 'Layanan', 'Service'), w: 68 - 18 * kol.length, a: 'l' }, ...kol.map(k => ({ h: String(k.h || '').trim(), w: 18, a: 'l' })), { ...kepala(jd.q, 'Qty'), w: 10, a: 'c' }, { ...kepala(jd.t, 'Tarif (Rp)', 'Rate (Rp)'), w: 22, a: 'r' }],
        baris: rows.map((r, i) => ({ k: (i === 0 ? 'gf ' : '') + (i === rows.length - 1 ? 'gl' : ''), c: [{ v: String(r.n).trim(), b: true, sat: [r.satuan, r.ket].filter(Boolean).join(' · ') }, ...kol.map(k => isi(r, k) || '—'), { v: qty(r), a: 'c' }, { v: angkaDok(num(r.jual)), rp: true }] })) };
    }
    if (gaya) return { jenis: 'tabel', ...gaya, ...(h ? { huruf: h } : {}), cap: pakaiH ? tanpaHuruf(judul) : judul, kolom: [{ ...kepala(jd.n, 'Layanan', 'Service'), w: 58, a: 'l' }, ...kol.map(k => ({ h: String(k.h || '').trim(), w: 20, a: 'r' })), { ...kepala(jd.q, 'Qty'), w: 12, a: 'c' }, { ...kepala(jd.t, 'Tarif (Rp)', 'Rate (Rp)'), w: 30, a: 'r' }],
      baris: rows.map((r, i) => ({ k: (i === 0 ? 'gf ' : '') + (i === rows.length - 1 ? 'gl' : ''), c: [{ v: String(r.n).trim(), b: true, sat: [r.satuan, r.ket].filter(Boolean).join(' · ') }, ...kol.map(k => nilaiKol(isi(r, k)) || '—'), { v: qty(r), a: 'c' }, { v: angkaDok(num(r.jual)), rp: true }] })) };
    let no = 0;
    return { jenis: 'tabel', ...(kelasT ? { kelas: kelasT } : {}), cap: h ? `${h}. ${tanpaHuruf(judul)}` : judul, kolom: [{ h: 'No', w: 6, a: 'c' }, { h: 'Layanan', w: 34, a: 'l' }, { h: 'Satuan', w: 18, a: 'l' }, { h: 'Qty', w: 8, a: 'c' }, { h: 'Tarif (Rp)', w: 16, a: 'r' }, { h: 'Keterangan', w: 18, a: 'l' }],
      baris: rows.map(r => ({ c: [String(++no), String(r.n).trim(), r.satuan || '—', qty(r), angkaDok(num(r.jual)), r.ket || '—'] })) };
  });
}
const barisBlokX = st => blokXRows(st).map(({ b, r }) => ({ item: String(r.n).trim(), satuan: r.satuan || '', qty: ada(num(r.qty)) && num(r.qty) > 0 ? num(r.qty) : 1, jual: num(r.jual), modal: ada(num(r.modal)) ? num(r.modal) : null, desk: r.ket || '', bagian: String(b.judul || '').trim() }));
const adaGalatKosong = g => /^(Isi minimal|Pilih |Centang)/.test(g);
function cekGabung(cfg, st) {
  const c = panggil(cfg, 'cek', st) || { galat: [], peringatan: [] };
  const X = blokXAda(st), tambahan = [];
  X.forEach(b => (b.rows || []).forEach(r => { if (String(r.n || '').trim() && !(num(r.jual) > 0)) tambahan.push(`Baris “${String(r.n).trim()}” di blok “${b.judul}” belum punya harga jual.`); if (!String(r.n || '').trim() && num(r.jual) > 0) tambahan.push(`Ada baris di blok “${b.judul}” yang punya harga tetapi belum ada nama layanan.`); }));
  const galat = blokXRows(st).length ? (c.galat || []).filter(g => !adaGalatKosong(g)) : (c.galat || []);
  return { galat: [...galat, ...tambahan.filter(t => /belum ada nama/.test(t))], peringatan: [...(c.peringatan || []), ...tambahan.filter(t => !/belum ada nama/.test(t))] };
}
async function konfirmasiFL(o) { return C().konfirmasi ? await C().konfirmasi(o) : confirm(o.judul); }
/* Pop-up peringatan sebelum Pratinjau dan Terbitkan: layanan yang dicentang tetapi harga jualnya belum diisi akan memakai harga referensi. Ditanya sekali per daftar yang sama. */
let refSetuju = { id: null, sig: '' };
FL.konfirmasiReferensi = async e => {
  const cfg = cfgDari(e && e.formLini); if (!cfg || !cfg.refJual) return true;
  const M = mesinDari(cfg); if (!M || !M.itemReferensi) return true;
  const daftar = M.itemReferensi(e.formLini.s, cfg); if (!daftar.length) return true;
  const sig = JSON.stringify(daftar.map(x => [x.nama, x.harga])); if (refSetuju.id === (e.id || null) && refSetuju.sig === sig) return true;
  const tampil = daftar.slice(0, 12).map(x => `<li><span>${esc(x.nama)}</span> <b>${fmtRp(x.harga)}</b></li>`).join('') + (daftar.length > 12 ? `<li>dan ${daftar.length - 12} layanan lain</li>` : '');
  const ya = await konfirmasiFL({ judul: 'Harga jual belum terisi', aksi: 'Lanjutkan dengan harga referensi', isi: `<p>Tarif ${daftar.length === 1 ? 'layanan ini belum terisi' : `${daftar.length} layanan ini belum terisi`}. Jika tidak diisi, sistem mengisinya otomatis berdasarkan <b>harga referensi jual</b>:</p><ul class="fl-ref-daftar">${tampil}</ul><p>Pilih <b>Lanjutkan</b> untuk memakai harga referensi, atau <b>Batal</b> untuk kembali dan mengisi harganya sendiri.</p>` });
  if (ya) refSetuju = { id: e.id || null, sig };
  return !!ya;
};

/* Depo (lini dengan rekomendasi bawaan): layanan tercentang yang kolom harganya kosong dan tidak punya rekomendasi. Angka 0 yang diketik berarti sengaja tidak ditawarkan. */
FL.hargaKosong = e => {
  const cfg = cfgDari(e && e.formLini); if (!cfg || !cfg.rekAwal) return [];
  const st = e.formLini.s, out = [];
  cfg.bagian.forEach((b, bi) => { if (st.off && st.off[bi]) return; (st.rows[bi] || []).forEach(r => {
    if (!rowAktif(r, b.kolom) || !String(r.uraian || '').trim()) return;
    const kolNum = b.kolom.filter(k => k.num && !(k.k === 'h40' && satuTunggal(b, r))), ukuran = kolNum.filter(k => tanpaIsi(r[k.k]) && rekOtomatis(cfg, b, r, k) === null).map(k => String(k.nama).replace(/\s*\(Rp\)\s*$/i, ''));
    if (ukuran.length) out.push({ nama: String(r.uraian).trim(), ukuran, semua: ukuran.length === kolNum.length });
  }); });
  return out;
};
/* Pop-up sebelum terbit: ada tarif yang belum diisi. Tidak memblokir; bila dilanjutkan, layanan tanpa harga tidak tampil di PDF. Ditanya sekali per daftar yang sama. */
let kosongSetuju = { id: null, sig: '' };
FL.konfirmasiKosong = async e => {
  const daftar = FL.hargaKosong(e); if (!daftar.length) return true;
  const sig = JSON.stringify(daftar.map(x => [x.nama, x.ukuran])); if (kosongSetuju.id === (e.id || null) && kosongSetuju.sig === sig) return true;
  const tampil = daftar.slice(0, 12).map(x => `<li><b>${esc(x.nama)}</b> <span>${x.semua ? 'belum ada harga' : esc(x.ukuran.join(', ')) + ' belum diisi'}</span></li>`).join('') + (daftar.length > 12 ? `<li>dan ${daftar.length - 12} layanan lain</li>` : '');
  const ya = await konfirmasiFL({ judul: 'Ada tarif yang belum diisi', aksi: 'Lanjutkan tanpa layanan ini', batal: 'Kembali, isi tarif', isi: `<p>${daftar.length === 1 ? 'Satu layanan tercentang belum punya harga' : `${daftar.length} layanan tercentang belum punya harga`} dan tidak ada harga rekomendasinya. Jika dilanjutkan, layanan tanpa harga <b>tidak ditampilkan di PDF</b> (ukuran yang kosong tampil “—”). Penerbitan tidak diblokir.</p><ul class="mr-konfirm__daftar">${tampil}</ul>` });
  if (ya) kosongSetuju = { id: e.id || null, sig };
  return !!ya;
};

/* ============================ JEMBATAN KE EDITOR QUOTATION ============================ */
const URUT_DAFTAR = ['depo', 'distribusi_kecil', 'trucking_trailer', 'sewa_unit', 'customs_clearance', 'gudang_plb', 'sewa_container_empty', 'gudang', 'open_yard', 'freight_forwarding'];
/* ============================ FORMAT LINI BUATAN (F-02..F-04): definisi disimpan di Firestore (format_lini), dijalankan oleh mesin tabel ============================ */
FL.formatBuatan = [];
function cfgDariDef(d) {
  const kolom = (d.kolom || []).map(k => ({ k: k.k, nama: k.nama, num: !!k.num, ph: k.ph || '' })), teks = kolom.filter(k => !k.num), angkaK = kolom.filter(k => k.num);
  const kUr = teks[0] ? teks[0].k : null, kSat = (teks.find(k => /satuan|unit|uom/i.test(k.nama)) || {}).k, huruf = i => String.fromCharCode(65 + (i % 26));
  const bagian = (d.bagian || []).map((b, i) => ({ judul: `${huruf(i)}. ${b.judul}`, sub: b.sub || '', kolom: clone(kolom), baris: (b.baris || []).map(r => Object.fromEntries(kolom.map(k => [k.k, r[k.k] ?? '']))) }));
  const lebar = (() => { const nNum = angkaK.length, nTek = teks.length, sisa = 94 - 15 * nNum; const wTek = nTek ? Math.max(10, Math.floor(sisa / nTek)) : 0; const w = kolom.map(k => k.num ? 15 : wTek); const tot = 6 + w.reduce((a, b) => a + b, 0); return w.map(x => Math.round(x * 100 / tot * 10) / 10); })();
  return { key: d.kode, mesin: 'tabel', liniKey: d.kode, katLini: d.kode, nama: d.nama, judul: d.judul || `Penawaran ${d.nama}`, ket: d.ket || '', pembuka: d.pembuka || '', custom: true, bagian,
    baris(st) {
      const out = [];
      this.bagian.forEach((b, bi) => { if (st.off && st.off[bi]) return; (st.rows[bi] || []).forEach(r => angkaK.forEach(k => {
        const j = num(r[k.k]); const nm = String(r[kUr] || '').trim(); if (!(j > 0) || !nm) return;
        out.push({ item: angkaK.length > 1 ? `${nm} (${k.nama})` : nm, satuan: kSat ? (r[kSat] || '') : '', jual: j, modal: angkaK.length === 1 ? modalMR(d.kode, nm) : null,
          desk: kolom.filter(x => !x.num && x.k !== kUr && x.k !== kSat).map(x => r[x.k]).filter(Boolean).join(' · '), bagian: tanpaHuruf(b.judul) });
      })); });
      return out;
    },
    dok(st) {
      let no = 0; const blok = [];
      this.bagian.forEach((b, bi) => {
        if (st.off && st.off[bi]) return;
        const rows = (st.rows[bi] || []).filter(r => angkaK.some(k => num(r[k.k]) > 0)); if (!rows.length) return;
        blok.push({ jenis: 'tabel', cap: tanpaHuruf(judulTampil(st, bi, b)), sub: b.sub, kolom: [{ h: 'No', w: 6, a: 'c' }, ...kolom.map((k, i) => ({ h: k.nama, w: lebar[i], a: k.num ? 'c' : 'l' }))],
          baris: rows.map(r => ({ c: [String(++no), ...kolom.map(k => k.num ? hargaSel(r[k.k]) : (String(r[k.k] ?? '').trim() || '—'))] })) });
      });
      return { blok, catatan: [] };
    },
    cek(st) { return { galat: this.baris(st).length ? [] : [`Isi minimal satu tarif ${d.nama}.`], peringatan: [] }; } };
}
FL.daftarkan = d => { if (!d || !d.kode) return; if (LINI[d.kode] && !LINI[d.kode].custom) return; LINI[d.kode] = cfgDariDef(d); };
FL.muatFormat = arr => { FL.formatBuatan = Array.isArray(arr) ? arr.map(x => ({ ...x })) : []; FL.formatBuatan.forEach(FL.daftarkan); };
FL.kodeDipakai = k => !!LINI[k];
FL.cfgLini = key => LINI[key] || null;
/* apakah formulir lini ini punya fitur tarif minimum dari Master Rate (untuk saklar di Pengaturan lini) */
FL.dukungMin = k => !!(LINI[k] && LINI[k].tarifMinimum);
/* daftar harga rekomendasi template (untuk tab di Pengaturan lini): blok > layanan > kolom ukuran, dengan angka bawaan */
FL.rekDaftar = lini => {
  const cfg = LINI[lini]; if (!cfg || !cfg.rekAwal) return null;
  return cfg.bagian.map(b => ({ judul: tanpaHuruf(b.judul), baris: b.baris.map(r => ({ nama: r.uraian, sel: b.kolom.filter(k => k.num && !(k.k === 'h40' && satuTunggal(b, r))).map(k => { const sp = minSpek(cfg, b, r, k); if (!sp) return null; const kunci = kunciMin(sp.nama, sp.dim); return { label: satuTunggal(b, r) ? 'Tarif' : String(k.nama).replace(/\s*\(Rp\)\s*$/i, ''), kunci, def: cfg.rekAwal[kunci] ?? null, span: satuTunggal(b, r) }; }).filter(Boolean) })) }));
};
/* daftar tarif minimum untuk tab di Pengaturan lini: sama dengan rekDaftar, tetapi angka abu-abu = minimum otomatis (modal tertinggi vendor + markup) */
FL.minDaftar = lini => {
  const cfg = LINI[lini]; if (!cfg || !cfg.rekAwal) return null;
  return cfg.bagian.map(b => ({ judul: tanpaHuruf(b.judul), baris: b.baris.map(r => ({ nama: r.uraian, sel: b.kolom.filter(k => k.num && !(k.k === 'h40' && satuTunggal(b, r))).map(k => { const sp = minSpek(cfg, b, r, k); if (!sp) return null; const kand = minKandidat(cfg.liniKey, sp.nama, sp.dim); return { label: satuTunggal(b, r) ? 'Tarif' : String(k.nama).replace(/\s*\(Rp\)\s*$/i, ''), kunci: kunciMin(sp.nama, sp.dim), def: kand.length ? kand[0].min : null, span: satuTunggal(b, r) }; }).filter(Boolean) })) }));
};
FL.daftar = () => [...URUT_DAFTAR, ...FL.formatBuatan.map(d => d.kode).filter(k => LINI[k] && !URUT_DAFTAR.includes(k))].map(k => ({ key: k, nama: LINI[k].nama, ket: LINI[k].ket, custom: !!LINI[k].custom }));
function migrasiSce(fl) {
  const s = fl && fl.s; if (!s || fl.lini !== 'sewa_container_empty' || s.rows) return;
  const rows = [];
  Object.entries(s.pilih || {}).forEach(([key, c]) => { const t = TIPE_SCE.find(x => x.key === key) || katalogLini('sewa_container_empty', 'tipe').map(k => ({ key: k.id, g: k.g, n: k.n })).find(x => x.key === key); if (!t) return;
    ['harian', 'mingguan', 'bulanan'].forEach(p => { const v = (c || {})[p]; if (v && ada(v.jual) && num(v.jual) > 0) rows.push({ tipe: t.g, ukuran: t.n, periode: p[0].toUpperCase() + p.slice(1), harga: v.jual, ket: '' }); }); });
  fl.s = { rows: { 0: rows.length ? rows : clone(LINI.sewa_container_empty.bagian[0].baris) }, opsi: {} };
}
const cfgDari = fl => { if (fl && fl.lini === 'sewa_container_empty') migrasiSce(fl); return fl && LINI[fl.lini]; };
const mesinDari = cfg => cfg && MESIN[cfg.mesin];
const panggil = (cfg, nama, st, ...arg) => { if (cfg && typeof cfg[nama] === 'function') return cfg[nama](st, ...arg); const M = mesinDari(cfg); if (M && typeof M[nama] === 'function') return M[nama](st, cfg, ...arg); return undefined; };
FL.liniKey = fl => { const cfg = cfgDari(fl); if (!cfg) return ''; if (cfg.liniKey) return cfg.liniKey; const M = mesinDari(cfg); return M && M.liniKey ? M.liniKey(fl.s) : ''; };
FL.nama = fl => { const c = cfgDari(fl); return c ? c.nama : ''; };

/* quotation baru dari format lini */
FL.terapkanAwal = (e, key) => {
  const cfg = LINI[key]; if (!cfg) return; const M = mesinDari(cfg);
  e.formLini = { lini: key, v: FL.versi, s: M.awal(cfg) };
  UI.tambah = null; UI.trl = UI.truk = null; UI.addTipe = false; UI.langkah = 1; UI.ubahBlok = null; UI.ubahBaris = null; UI.buka = new Set([0]); UI.ket = new Set();
  if (!String(e.judul || '').trim()) e.judul = cfg.judul;
  e.tipe = cfg.tipe || 'satuan'; e.tabelMode = 'lini'; e.modeTambahan = 'rinci';
  /* kalimat pembuka dan penutup: kerangka baku seragam (R.kalimatDasar). Hanya format lini buatan sendiri yang boleh membawa kalimat pembuka sendiri. */
  e.gayaLini = ''; e.presetId = null; e.pembukaEn = ''; e.penutupEn = '';
  e.pembukaTeks = cfg.custom && cfg.pembuka ? cfg.pembuka : null; e.penutupTeks = null;
  if (key === 'freight_forwarding') e.berlakuSampai = tambahHari(hariIni(), Number(FL.ffMaster().masaBerlakuHari) || 5);
  /* nilai bawaan S&K lini ini (masa berlaku, TOP jasa, TOP reimbursement, denda) dari Pengaturan dokumen */
  const R = QT()._R, sk = R && R.syaratLini ? R.syaratLini(key) : null;
  if (sk) Object.assign(e, { berlakuSampai: hariIni().slice(0, 4) + '-12-31', topLayanan: sk.topLayanan, topPihak: sk.topPihak, dendaPihak: sk.dendaPihak, dendaPihakAktif: sk.dendaAktif, dendaBulan: sk.dendaBulan, dendaBulanAktif: sk.dendaBulanAktif });
  FL.sinkron(e);
};
/* isi formulir -> baris quotation (dipakai untuk total, margin, rate disetujui, laporan, Word) */
FL.sinkron = e => {
  const cfg = cfgDari(e && e.formLini); if (!cfg) return;
  if (cfg.judulArah) e.judul = cfg.judulArah(e.formLini.s, e.judul);
  /* FF: internasional English, domestik Indonesia; hanya saat jenis berganti, sehingga pilihan sendiri tetap */
  if (cfg.mesin === 'ff') { const s = e.formLini.s; if (s.jenis && s.bhsUntuk !== s.jenis) { e.bahasa = s.jenis === 'intl' ? 'en' : 'id'; s.bhsUntuk = s.jenis; } }
  const lk = FL.liniKey(e.formLini), nm = (C().namaLini ? C().namaLini(lk) : '') || cfg.nama;
  const rows = [...(panggil(cfg, 'baris', e.formLini.s) || []), ...(cfg.mesin === 'ff' ? [] : barisBlokX(e.formLini.s))];
  e.baris = rows.map((r, i) => {
    const l = r.liniKey || lk, modal = ada(r.modal) ? Math.round(Number(r.modal)) : null;
    return { id: 'fl' + i, jenis: 'rate', urut: i, liniKey: l, liniNama: l === lk ? nm : ((C().namaLini && C().namaLini(l)) || nm), item: String(r.item || '').trim(), itemEn: '', deskripsi: r.desk || '', satuan: r.satuan || '', qty: ada(r.qty) ? Number(r.qty) : 1,
      jual: Math.round(Number(r.jual) || 0), modal, jualSaran: null, dioverride: true, asing: false, bagian: r.bagian || '', modalDariMR: false, dariFormulir: true, minJual: ada(r.min) && Number(r.min) > 0 ? Math.round(Number(r.min)) : null };
  });
};
/* ringkasan untuk kartu daftar / mode baca */
FL.label = q => q && q.formLini ? `Format ${FL.nama(q.formLini)}` : '';

/* P-01: peringatan jadi pintasan. S&K di Master Rate dibuka di tab baru (draf tidak hilang); isian di formulir diberi fokus. */
const TUJU_MR = { 'Sewa Unit': 'sewa_unit', 'Trucking Trailer': 'trucking_trailer', 'Distribusi Kendaraan Kecil': 'distribusi_kecil' };
const TUJU_FOKUS = [[/nama gudang/i, '[data-fl="spek.nama"]'], [/kurs referensi/i, '[data-fl*="kurs"]'], [/google maps/i, '[data-fl="spek.maps"]'], [/harga sewa lahan|tarif|harga jual/i, '#fl-root input[data-fn="1"]']];
function liTuju(t) {
  const m = /Master Rate > Lini Bisnis > ([^.]+)\./.exec(t), id = m && TUJU_MR[m[1].trim()];
  if (id) return `<button type="button" class="fl-tuju" data-tuju-mr="${id}" title="Buka isian S&K di Master Rate (tab baru)">${esc(t)} <span>Isi sekarang ↗</span></button>`;
  const f = TUJU_FOKUS.find(([re]) => re.test(t));
  return f ? `<button type="button" class="fl-tuju" data-tuju-fokus="${esc(f[1])}" title="Ke isian ini">${esc(t)}</button>` : esc(t);
}
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('.fl-tuju'); if (!b) return;
  if (b.dataset.tujuMr) { window.open('app.html#master-rate', '_blank', 'noopener'); try { localStorage.setItem('islhub-sk-buka', b.dataset.tujuMr); } catch (e) { /* abaikan */ }; return; }
  const el = b.dataset.tujuFokus && document.querySelector(b.dataset.tujuFokus); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); try { el.focus({ preventScroll: true }); } catch (e) { } }
});

/* ---------- geser urutan: pegangan (mouse dan sentuh) atau panah atas/bawah ---------- */
const saudaraGeser = el => [...el.parentElement.querySelectorAll(`:scope > [data-gsr="${el.dataset.gsr}"]`)];
/* urut = indeks lama menurut susunan baru; yang tidak tampil (blok disembunyikan) tetap di tempatnya */
function terapkanUrutan(jenis, x, urut) {
  const e = editAktif(); if (!e) return;
  const st = e.formLini.s, cfg = cfgDari(e.formLini), bi = +String(x).split('.')[0], tampil = new Set(urut);
  const susun = arr => { let n = 0; return arr.map((v, i) => tampil.has(i) ? arr[urut[n++]] : v); };
  if (jenis === 'blok') {   /* nomor >= jumlah blok bawaan = blok buatan ke-(nomor - jumlah) */
    const N = cfg.bagian.length, baru = urut.map(g => g < N ? g : st.blokX[g - N].id), ikut = new Set(baru); let n = 0;
    st.urut = urutCampur(cfg, st).map(k => ikut.has(k) ? baru[n++] : k);
  }
  else if (jenis === 'baris') st.rows[bi] = susun(st.rows[bi]);
  else if (jenis === 'lok') { const rs = st.rows[bi], K = kelompokKartu(rs), kepala = K.map(k => k.idx[0]); let n = 0; const baru = kepala.map(i => tampil.has(i) ? urut[n++] : i); st.rows[bi] = baru.flatMap(i => K.find(k => k.idx[0] === i).idx.map(j => rs[j])); }
  else st.blokX[bi].rows = susun(st.blokX[bi].rows);
  UI.ubahBaris = null; UI.ket = new Set();
}
document.addEventListener('pointerdown', ev => {
  const g = ev.target.closest && ev.target.closest('[data-geser]'); if (!g || !dalamForm(g) || ev.button > 0) return;
  const el = g.closest('[data-gsr]'), awal = saudaraGeser(el).map(n => +n.dataset.gi).join();
  ev.preventDefault(); el.classList.add('is-geser');
  const gerak = m => {
    if (m.clientY < 90) scrollBy(0, -12); else if (m.clientY > innerHeight - 90) scrollBy(0, 12);
    const lain = saudaraGeser(el).filter(n => n !== el), sesudah = lain.find(n => { const k = n.getBoundingClientRect(); return m.clientY < k.top + k.height / 2; });
    if (sesudah) { if (el.nextElementSibling !== sesudah) sesudah.before(el); } else if (lain.length && lain[lain.length - 1].nextElementSibling !== el) lain[lain.length - 1].after(el);
  };
  const selesai = () => {
    ['pointermove', 'pointerup', 'pointercancel'].forEach(n => document.removeEventListener(n, n === 'pointermove' ? gerak : selesai));
    el.classList.remove('is-geser');
    const urut = saudaraGeser(el).map(n => +n.dataset.gi);
    if (urut.join() !== awal) { terapkanUrutan(g.dataset.geser, g.dataset.x, urut); gambarUlang(); }
  };
  document.addEventListener('pointermove', gerak); document.addEventListener('pointerup', selesai); document.addEventListener('pointercancel', selesai);
});
document.addEventListener('keydown', ev => {
  const g = ev.target.closest && ev.target.closest('[data-geser]'), arah = { ArrowUp: -1, ArrowDown: 1 }[ev.key]; if (!g || !arah || !dalamForm(g)) return;
  ev.preventDefault();
  const el = g.closest('[data-gsr]'), urut = saudaraGeser(el).map(n => +n.dataset.gi), i = urut.indexOf(+el.dataset.gi), ke = i + arah;
  if (ke < 0 || ke >= urut.length) return;
  [urut[i], urut[ke]] = [urut[ke], urut[i]];
  const jenis = g.dataset.geser; terapkanUrutan(jenis, g.dataset.x, urut); gambarUlang();
  /* blok dikenali dari indeks asli; baris berpindah indeks sesudah disusun ulang */
  const x = jenis === 'blok' || jenis === 'lok' ? g.dataset.x : `${g.dataset.x.split('.')[0]}.${[...urut].sort((a, b) => a - b)[ke]}`;
  const baru = rootEl().querySelector(`[data-geser="${jenis}"][data-x="${x}"]`); if (baru) baru.focus();
});

/* ---------- tampilan ---------- */
function isiForm(e) {
  const fl = e.formLini, cfg = cfgDari(fl), M = mesinDari(cfg); if (!cfg || !M) return '<div class="fl-mut">Format lini tidak dikenal.</div>';
  const cek = cekGabung(cfg, fl.s);
  const peringatan = [...cek.galat.map(t => `<li class="is-galat">${liTuju(t)}</li>`), ...cek.peringatan.map(t => `<li>${liTuju(t)}</li>`)].join('');
  return `<div class="fl-kepala"><div class="fl-kepala__t"><h3>${esc(cfg.nama)}</h3>${cfg.ket ? `<span class="qt-info"><button type="button" class="qt-info__ikon" aria-label="Tentang ${esc(cfg.nama)}"><span aria-hidden="true">i</span></button><span class="qt-info__pop" role="tooltip"><b>Tentang ${esc(cfg.nama)}</b><p>${esc(cfg.ket)}</p></span></span>` : ''}</div>
    <label class="qt-switch" ${(window.__ISL && window.__ISL.master) ? '' : 'style="display:none"'} title="Tampilkan modal dan margin (internal, tidak ikut PDF)"><input type="checkbox" data-fla="int" ${lihatInt() ? 'checked' : ''}> Tampilkan internal</label></div>
    ${peringatan ? `<ul class="fl-peringatan" data-flo>${peringatan}</ul>` : '<ul class="fl-peringatan" data-flo hidden></ul>'}
    ${M.html(fl.s, cfg, e)}${cfg.mesin === 'ff' ? '' : htmlBlokBawah(fl.s, cfg, M)}${cfg.galeri ? `<div class="fl-bagian">Lampiran foto unit <span class="fl-opsi">1 sampai 6 foto, judul bisa diubah; tanpa foto = tanpa lampiran</span></div>${htmlGaleri(fl.s.foto, 'foto', 'Tambah foto unit', true)}` : ''}`;
}
FL.render = e => `<section class="mr-kartu cu-kartu qt-k fl" id="fl-root">${isiForm(e)}</section>`;

/* ---------- dokumen (PDF) ---------- */
FL.dok = (q) => {
  const cfg = cfgDari(q && q.formLini); if (!cfg) return null;
  const d0 = panggil(cfg, 'dok', q.formLini.s, cfg.mesin === 'ff' ? q.bahasa || 'id' : undefined) || { blok: [] }, st = q.formLini.s, bx = cfg.mesin === 'ff' ? [] : dokBlokX(st, d0.blok || [], cfg.mesin === 'gudang'), idBx = blokXAda(st).filter(b => (b.rows || []).some(barisXValid)).map(b => b.id);
  const semua = [...(d0.blok || []), ...bx.map((b, i) => cfg.centang ? { ...b, _u: idBx[i] } : b)], d = cfg.mesin === 'ff' ? d0 : { ...d0, blok: cfg.centang ? susunCampur(cfg, st, semua) : semua };
  /* Firestore menolak array di dalam array: baris label-nilai disimpan sebagai objek { k, v } */
  const kv = a => (a || []).map(x => Array.isArray(x) ? { k: String(x[0] ?? ''), v: String(x[1] ?? '') } : x);
  /* aturan tata letak untuk SEMUA lini: blok tabel/kv tanpa baris dibuang, dan pita jalur hanya dipakai bila tepat di atas sebuah tabel yang berisi */
  const ada2 = b => (b.jenis === 'tabel' || b.jenis === 'kv' || b.jenis === 'chip') ? (b.baris || []).length > 0 : true;
  const bersih = (d.blok || []).filter(ada2).filter((b, i, a) => b.jenis !== 'jalur' || (a[i + 1] && a[i + 1].jenis === 'tabel'));
  return { blok: bersih.map(b => b.jenis === 'kv' ? { ...b, baris: kv(b.baris) } : b), info: kv(d.info), catatan: d.catatan || [], ...(d.ffInfo ? { ffInfo: d.ffInfo } : {}), ...(d.lampiran && d.lampiran.length ? { lampiran: d.lampiran } : {}), ...(d.infoChip ? { infoChip: true } : {}), ...(d.galLamp ? { galLamp: d.galLamp } : {}), ...(d.skUtuh ? { skUtuh: true } : {}), ...(d.gaya3 ? { gaya3: true } : {}) };
};
/* syarat tambahan: S&K tipe body/buntut/varian dari master, ketentuan dinamis. FF: menggantikan seluruh S&K. */
FL.rincianDok = f => { const cfg = cfgDari(f); return cfg && cfg.rincianDok ? cfg.rincianDok(f.s) : null; };
FL.tncSaring = q => { const cfg = cfgDari(q && q.formLini); return (cfg && panggil(cfg, 'saringSk', q.formLini.s)) || null; };
/* S&K yang sudah disunting tersimpan di quotation: saat tipe sewa diganti, butir khusus tipe lain ditukar dengan butir tipe aktif; butir buatan atau suntingan sendiri tetap */
FL.sesuaikanTipeSewa = (q, daftar) => {
  const f = q && q.formLini; if (!f || f.lini !== 'sewa_unit') return daftar;
  const st = f.s, aktif = suTipe(st), butir = t => LINI.sewa_unit.tnc({ ...st, opsi: { ...st.opsi, tipeSewa: t } })[0].items, kini = butir(aktif);
  /* booking fee: ikut pilihan formulir */
  const bf = kini.find(x => SU_BOOKING_RE.test(x)), j = daftar.findIndex(x => SU_BOOKING_RE.test(x.teks));
  if (j >= 0 && daftar[j].teks !== bf) daftar = bf ? daftar.map((x, n) => n === j ? { ...x, teks: bf } : x) : daftar.filter((x, n) => n !== j);
  else if (j < 0 && bf) daftar = [...daftar, { id: 'su-bf', teks: bf, aktif: true }];
  const asing = new Set(Object.keys(SU_NAMA).filter(t => t !== aktif).flatMap(butir).filter(x => !kini.includes(x)));
  const i = daftar.findIndex(x => asing.has(x.teks)); if (i < 0) return daftar;
  const sisa = daftar.filter(x => !asing.has(x.teks)), ada = new Set(sisa.map(x => x.teks)), lain = Object.keys(SU_NAMA).filter(t => t !== aktif).map(butir);
  const baru = kini.filter(x => !ada.has(x) && !lain.every(l => l.includes(x))).map((teks, n) => ({ id: 'su' + n, teks, aktif: true }));
  sisa.splice(i, 0, ...baru); return sisa;
};
FL.tncTambahan = q => { const cfg = cfgDari(q && q.formLini); if (!cfg) return []; return panggil(cfg, 'tnc', q.formLini.s) || []; };
FL.tncGanti = q => { const cfg = cfgDari(q && q.formLini); if (!cfg) return null; const M = mesinDari(cfg); return M && M.tncGanti ? M.tncGanti(q.formLini.s, cfg) : null; };
FL.validasi = q => { const cfg = cfgDari(q && q.formLini); if (!cfg) return []; return cekGabung(cfg, q.formLini.s).galat || []; };

/* ---------- data awal (sekali): S&K per lini dan template FF dimuat ke Pengaturan dokumen ---------- */
/* v2: menambah butir S&K bawaan yang belum ada untuk tiap lini (v1 melewati lini yang sudah punya satu butir, sehingga S&K Trucking Trailer tidak lengkap).
   Dianggap sudah ada bila kemiripan kata >= 0,6 dengan butir yang tersimpan (teks bawaan Pengaturan dan FL.TNC_LINI tidak identik). */
/* 23 Nov 2026: S&K Open Yard bawaan diganti (12 butir pilihan pemilik). Butir bawaan lama yang belum disunting dibuang; butir sunting atau buatan pengguna dipertahankan. Sekali (p.syaratOyVer). */
const OY_LAMA = ['Deposit jaminan wajib dibayar sebelum lahan diserahterimakan.', 'Deposit dikembalikan setelah masa sewa berakhir, dikurangi kerusakan lahan atau tunggakan.', 'Biaya listrik, air, dan layanan lain ditagihkan sesuai pemakaian atau realisasi.', 'Lahan diserahterimakan dalam kondisi yang dicatat di berita acara serah terima.'];
const migrasiSyaratOy = p => {
  if (p.syaratOyVer >= 1) return false;
  p.tnc = Array.isArray(p.tnc) ? p.tnc : [];
  const idDari = t => String((t.teks && t.teks.id) || ''), lama = new Set(OY_LAMA.map(normT));
  p.tnc = p.tnc.filter(t => !(t.kat === 'open_yard' && lama.has(normT(idDari(t)))));
  const ada = new Set(p.tnc.filter(t => t.kat === 'open_yard').map(t => normT(idDari(t))));
  FL.TNC_LINI.open_yard.forEach((tx, i) => { if (!ada.has(normT(tx))) p.tnc.push({ id: 'oy' + (i + 1), kat: 'open_yard', kategori: 'lainnya', teks: { id: tx, en: FL.TNC_LINI_EN.open_yard[i] || '' }, aktif: true }); });
  p.syaratOyVer = 1; return true;
};
FL.seedPengaturan = p => {
  if (!p) return false;
  const oy = migrasiSyaratOy(p);
  if (p.seedFL === 'v2') return oy;
  p.tnc = Array.isArray(p.tnc) ? p.tnc : [];
  const kata = t => new Set(String(t || '').toLowerCase().match(/[a-z0-9]+/g) || []);
  const mirip = (x, y) => { const u = new Set([...x, ...y]); let i = 0; x.forEach(w => { if (y.has(w)) i++; }); return u.size ? i / u.size : 0; };
  /* CC dan depo mengikuti contoh quotation (lihat pustaka syarat di app-core), jadi tidak diisi dari data lama */
  Object.entries(FL.TNC_LINI).forEach(([kat, list]) => {
    if (kat === 'customs_clearance' || kat === 'depo' || kat === 'distribusi_kecil') return;
    list.forEach((teks, i) => {
      const ada = p.tnc.filter(t => t.kat === kat && t.teks && t.teks.id).map(t => kata(t.teks.id));
      if (ada.some(k => mirip(k, kata(teks)) >= 0.6)) return;
      p.tnc.push({ id: `fl2-${kat}-${i + 1}`, kat, kategori: 'lainnya', teks: { id: teks, en: ((FL.TNC_LINI_EN[kat] || [])[i]) || '' }, aktif: true });
    });
  });
  if (!p.ffMaster) p.ffMaster = clone(FL.FF_AWAL);
  p.seedFL = 'v2'; return true;
};

/* ---------- penyegaran ---------- */
const rootEl = () => document.getElementById('fl-root');
const editAktif = () => { const Q = QT()._Q; return Q && Q.edit && Q.edit.formLini ? Q.edit : null; };
function kabari() { const e = editAktif(); if (!e) return; FL.sinkron(e); if (QT()._ubahFL) QT()._ubahFL(); }
function gambarUlang() {
  const e = editAktif(), r = rootEl(); if (!e || !r) return;
  const a = document.activeElement, fk = a && r.contains(a) && a.dataset ? a.dataset.fl : null, sel = fk && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null;
  r.innerHTML = isiForm(e);
  if (fk) { const n = r.querySelector(`[data-fl="${CSS.escape(fk)}"]`); if (n) { n.focus({ preventScroll: true }); try { if (sel) n.setSelectionRange(sel[0], sel[1]); } catch (er) { } } }
  kabari();
}
/* saat mengetik: hanya nilai turunan dan teks hasil yang diperbarui. Kolom yang sedang diketik tidak disentuh, keyboard tidak tertutup. */
function segarNilai() {
  const e = editAktif(), r = rootEl(); if (!e || !r) return;
  const t = document.createElement('div'); t.innerHTML = isiForm(e).replace(/<img\b[^>]*>/g, '<i></i>');
  const a = document.activeElement, L = r.querySelectorAll('[data-fl]'), B = t.querySelectorAll('[data-fl]');
  if (L.length === B.length) L.forEach((el, i) => { const b = B[i]; if (el.dataset.fl === b.dataset.fl && el.hasAttribute('data-rendah') !== b.hasAttribute('data-rendah')) el.toggleAttribute('data-rendah', b.hasAttribute('data-rendah')); if (el.dataset.fl === b.dataset.fl && el.tagName === 'INPUT') { if (el.placeholder !== b.placeholder) el.placeholder = b.placeholder; if (el.hasAttribute('data-ghost') !== b.hasAttribute('data-ghost')) el.toggleAttribute('data-ghost', b.hasAttribute('data-ghost')); } if (el === a || el.dataset.fl !== b.dataset.fl || el.type === 'checkbox' || el.type === 'file') return; if (el.tagName === 'SELECT') { if (el.value !== b.value) el.value = b.value; return; } const v = b.tagName === 'TEXTAREA' ? b.value : b.getAttribute('value') || ''; if (el.value !== v) el.value = v; });
  const LO = r.querySelectorAll('[data-flo]'), BO = t.querySelectorAll('[data-flo]');
  if (LO.length === BO.length) LO.forEach((el, i) => { if (el.contains(a)) return; el.innerHTML = BO[i].innerHTML; el.className = BO[i].className; el.hidden = BO[i].hidden; });
  kabari();
}
let perluGambar = false;
const dalamForm = el => el && el.closest && el.closest('#fl-root');
const isian = el => el && el.matches && el.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]),textarea');

document.addEventListener('keydown', ev => {
  const g = ev.target; if (ev.key === 'Enter' && g && g.dataset && g.closest && g.closest('.fl-dsb__c') && dalamForm(g)) {
    const mm = /^(bodies\.[^.]+\.rows\.)(\d+)(\.h\..+)$/.exec(g.dataset.fl || ''); if (mm) { const n = rootEl().querySelector(`[data-fl="${CSS.escape(mm[1] + (+mm[2] + 1) + mm[3])}"]`); if (n) { ev.preventDefault(); n.focus(); n.select && n.select(); return; } }
  }
  const m = ev.target; if (ev.key === 'Enter' && m && m.dataset && m.dataset.flmin !== undefined && dalamForm(m)) { ev.preventDefault(); const bt = m.parentNode.querySelector('[data-fla="min-simpan"]'); if (bt) bt.click(); return; }
  const t = ev.target; if ((ev.key !== 'Enter' && ev.key !== 'Escape') || !t || !t.dataset || t.dataset.flblok === undefined || !dalamForm(t)) return;
  ev.preventDefault(); UI.ubahBlok = null; UI.ubahBaris = null; UI.ubahNamaDsb = false; gambarUlang();
});
document.addEventListener('input', ev => {
  const t = ev.target; if (!dalamForm(t) || !t.dataset || t.dataset.fl === undefined) return;
  const e = editAktif(); if (!e) return; const st = e.formLini.s, cfg = cfgDari(e.formLini), M = mesinDari(cfg);
  if (t.type === 'checkbox') return;
  const v = t.dataset.fn ? num(t.value) : t.value; setPath(st, t.dataset.fl, v); t.removeAttribute('data-bawaan');
  const struktur = M.ubah ? M.ubah(t.dataset.fl, st, cfg) : false;
  if (t.tagName === 'SELECT' || struktur === true) { if (t.tagName === 'SELECT') gambarUlang(); else perluGambar = true; }
  if (t.tagName !== 'SELECT') { segarNilai(); perluGambar = true; }
});
document.addEventListener('change', ev => {
  const t = ev.target; if (!dalamForm(t)) return; const e = editAktif(); if (!e) return; const st = e.formLini.s, cfg = cfgDari(e.formLini), M = mesinDari(cfg);
  if (t.dataset.fl !== undefined && t.type === 'checkbox') { setPath(st, t.dataset.fl, t.checked); gambarUlang(); return; }
  if (t.dataset.fl !== undefined && cfg.gantiKolom && cfg.gantiKolom(t.dataset.fl, st)) { setTimeout(() => { gambarUlang(); kabari(); }, 0); return; }
  if (t.dataset.ang) { t.value = nilaiKol(t.value); setPath(st, t.dataset.fl, t.value); kabari(); }
  if (t.dataset.fl !== undefined && t.dataset.fn && isian(t)) { const n = num(t.value); if (document.activeElement !== t) t.value = fmt(n); }
  if (t.dataset.ffcur !== undefined) {
    const [bi, ri] = t.dataset.ffcur.split('.').map(Number), r = (susunFF(st)[bi] || { rows: [] }).rows[ri];
    if (r && !gantiCurFF(st, r, t.value)) toast('Kode mata uang 3 huruf, misalnya USD.', 'bahaya');
    setTimeout(() => { gambarUlang(); kabari(); }, 0); return;
  }
  if (t.dataset.flfoto) { tambahFoto(t, st); return; }
  if (t.dataset.flprofil !== undefined) { if (t.value && M.profil) { M.profil(st, t.value); toast('Spesifikasi, fasilitas, dan foto diisi dari profil fasilitas. Periksa lagi sebelum diterbitkan.'); } gambarUlang(); return; }
  if (t.dataset.fla === 'kat-pilih') { const c = FL.katalog.find(k => k.id === t.dataset.flx); if (!c) return; if (M.katPilih) M.katPilih(st, c, t.checked); else M.aksi(t.checked ? 'kat-pilih-on' : 'kat-pilih-off', c.id, st, cfg, rootEl(), t.dataset.flg); gambarUlang(); return; }
  if (t.dataset.fla && t.type === 'checkbox') { jalankanAksi(t.dataset.fla, t.dataset.flx, t, e); return; }
});
document.addEventListener('focusout', ev => {
  if (!dalamForm(ev.target)) return;
  setTimeout(() => { const a = document.activeElement; if (perluGambar && !(isian(a) && dalamForm(a))) { perluGambar = false; gambarUlang(); } else if (isian(ev.target) && ev.target.dataset.fn && document.activeElement !== ev.target) ev.target.value = fmt(num(ev.target.value)); }, 60);
});
document.addEventListener('focusin', ev => { if (ev.target.dataset && ev.target.dataset.ffcur !== undefined) ev.target.select(); });
['pointerdown', 'mousedown'].forEach(n => document.addEventListener(n, ev => { if (ev.target.closest && ev.target.closest('.ff-saran')) ev.preventDefault(); }));
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('button[data-fla]'); if (!b || !dalamForm(b)) return;
  const e = editAktif(); if (!e) return; ev.preventDefault(); jalankanAksi(b.dataset.fla, b.dataset.flx, b, e);
});
async function jalankanAksi(a, x, el, e) {
  const st = e.formLini.s, cfg = cfgDari(e.formLini), M = mesinDari(cfg), root = rootEl();
  /* Distribusi: baris yang sudah berisi tujuan atau harga dikonfirmasi dulu sebelum dihapus; baris kosong langsung terhapus */
  if (a === 'tujuan-hapus' && cfg.mesin === 'trucking') {
    const [k, i] = String(x).split('.'), r = ((st.bodies[k] || {}).rows || [])[+i], isi = r && (String(r.tujuan || '').trim() || Object.values(r.h || {}).some(v => num(v) > 0));
    if (isi && !(await konfirmasiFL({ judul: 'Hapus baris?', isi: `Baris <b>${esc(r.tujuan || 'tanpa nama')}</b> beserta harganya dihapus dari quotation ini.`, aksi: 'Hapus baris', bahaya: true }))) return;
  }
  if (a === 'blokHapus' && cfg.mesin === 'trucking') {
    const bl = st.bodies[x], n = ((bl || {}).rows || []).filter(isiBaris).length;
    if (n && !(await konfirmasiFL({ judul: 'Hapus blok?', isi: `Blok <b>${esc(judulBlok(st, daftarBlok(st).find(z => z.key === x) || { key: x, nama: x }))}</b> beserta ${n} baris tujuan dan harganya dihapus dari quotation ini.`, aksi: 'Hapus blok', bahaya: true }))) return;
  }
  if (a === 'dstTemplat' && cfg.mesin === 'trucking') {
    const bl = st.bodies[x]; if (!bl || tipeBlok(x) !== 'boxdry') return;
    const p = rencanaTemplat(st, x), jml = p.baru.length + p.isi.length;
    if (!jml) return toast('Semua rute template sudah ada dan harganya terisi. Tidak ada yang perlu ditambahkan.');
    const ring = `<ul class="mr-konfirm__daftar"><li><b>${p.baru.length}</b> rute baru ditambahkan: ${esc(p.baru.map(z => z.r.tujuan).join(', ') || '-')}</li>${p.isi.length ? `<li>Harga kosong diisi di <b>${p.isi.length}</b> rute yang sudah ada</li>` : ''}<li>Pick up: <b>${esc(p.pk || 'tanpa pick up')}</b>${p.skemaBaru !== (bl.skema || '') ? ' (skema diubah ke satu pick up)' : ''}</li><li>Harga dari template: <b>${p.dariTpl}</b> sel${p.dariMin ? `, dari tarif minimum Master Rate: <b>${p.dariMin}</b> sel` : ''}</li><li>Kolom ditampilkan: ${esc(p.kls.join(', '))}</li></ul><p class="mr-sub" style="display:block;margin:0">Baris dan harga yang sudah Anda isi tidak ditimpa. Sel tanpa harga template dan tanpa tarif minimum dibiarkan kosong.</p>`;
    if (!(await konfirmasiFL({ judul: 'Isi dari template?', isi: ring, aksi: 'Isi sekarang' }))) return;
    bl.skema = p.skemaBaru; bl.rows = (bl.rows || []).filter(isiBaris);
    p.baru.forEach(z => { z.r.h = { ...(z.r.h || {}), ...z.h }; bl.rows.push(z.r); }); p.isi.forEach(z => { z.r.h = { ...(z.r.h || {}), ...z.h }; });
    st.tipe = st.tipe || {}; p.kls.forEach(k => { st.tipe[k] = true; }); UI.dsbPanel = null; UI.barisAktif = null; gambarUlang(); return;
  }
  if (a === 'kalk-buka') { bukaKalkulator(); return; }
  if (a === 'foto-hapus' && cfg.galeri) { const ks = String(x).split('.'), i = +ks.pop(), arr = getPath(st, ks.join('.')); if (arr) arr.splice(i, 1); gambarUlang(); return; }
  if (a === 'int') { const Q = QT()._Q; if (Q) Q.lihatInt = el.checked; gambarUlang(); return; }
  if (a === 'bx-tambah-blok') { const X = (st.blokX = blokXAda(st)); X.push({ id: uidF('bx'), judul: 'Blok ' + (X.length + 1), rows: [barisX()] }); gambarUlang(); return; }
  if (a === 'bx-kol') { const b = blokXAda(st)[+x]; if (b && (b.kol || []).length < 2) { (b.kol = b.kol || []).push({ id: uidF('k'), h: '' }); gambarUlang(); } return; }
  if (a === 'bx-kol-hapus') { const [bi, j] = String(x).split('.').map(Number), b = blokXAda(st)[bi]; if (b && b.kol) { const [k] = b.kol.splice(j, 1); if (k) (b.rows || []).forEach(r => { if (r.x) delete r.x[k.id]; }); gambarUlang(); } return; }
  if (a === 'bx-baris') { const b = blokXAda(st)[+x]; if (b) { b.rows.push(barisX()); gambarUlang(); } return; }
  if (a === 'bx-baris-hapus') { const [bi, ri] = String(x).split('.').map(Number), b = blokXAda(st)[bi]; if (b) { b.rows.splice(ri, 1); if (!b.rows.length) b.rows.push(barisX()); gambarUlang(); } return; }
  if (a === 'bx-hapus') {
    const b = blokXAda(st)[+x]; if (!b) return; const n = (b.rows || []).filter(r => String(r.n || '').trim() || ada(num(r.jual))).length;
    if (n && !(await konfirmasiFL({ judul: 'Hapus blok?', isi: `Blok “${esc(b.judul)}” dan ${n} baris di dalamnya dihapus dari penawaran ini.`, aksi: 'Hapus blok', bahaya: true }))) return;
    st.blokX.splice(+x, 1); gambarUlang(); return;
  }
  if (a === 'bx-ref') {
    const [pos, cid] = String(x).split('|'), [bi, ri] = pos.split('.').map(Number), r = ((blokXAda(st)[bi] || {}).rows || [])[ri], c = FL.katalog.find(k => k.id === cid); if (!r || !c) return;
    if (ada(c.jual)) r.jual = c.jual; if (ada(c.modal)) r.modal = c.modal; if (c.satuan && !String(r.satuan || '').trim()) r.satuan = c.satuan; if (c.ket && !String(r.ket || '').trim()) r.ket = c.ket; r._cid = c.id; gambarUlang(); return;
  }
  if (a === 'bx-simpan') {
    const [bi, ri] = String(x).split('.').map(Number), r = ((blokXAda(st)[bi] || {}).rows || [])[ri]; if (!r) return;
    if (!String(r.n || '').trim()) return toast('Isi nama layanan dulu sebelum menyimpan ke katalog.', 'bahaya');
    const lini = cfg.katLini || cfg.key, ada0 = refKatalog(lini, r.n); el.disabled = true;
    try {
      if (ada0) { const c = C(); await c.tulisDB(() => { const k = FL.katalog.find(z => z.id === ada0.id); if (k) Object.assign(k, { satuan: r.satuan || '', modal: ada(num(r.modal)) ? num(r.modal) : null, jual: ada(num(r.jual)) ? num(r.jual) : null, ket: r.ket || '', n: String(r.n).trim(), label: String(r.n).trim() }); }, () => FL.katalog.some(z => z.id === ada0.id && num(z.jual) === num(r.jual))); r._cid = ada0.id; toast('Item di katalog diperbarui. Tarif ini jadi referensi untuk penawaran berikutnya.'); }
      else { const d = await simpanKatalog({ lini, grup: 'tambahan', n: String(r.n).trim(), satuan: r.satuan || '', modal: ada(num(r.modal)) ? num(r.modal) : null, jual: ada(num(r.jual)) ? num(r.jual) : null, ket: r.ket || '', label: String(r.n).trim() }); r._cid = d.id; toast('Item disimpan ke katalog. Tarifnya jadi referensi kalau item yang sama dipakai lagi.'); }
    } catch (er) { toast(`<b>Gagal menyimpan item.</b> ${esc(er.message)}`, 'bahaya'); }
    el.disabled = false; gambarUlang(); return;
  }
  if (a === 'baris-simpan') {
    const [bi, ri] = String(x).split('.').map(Number), b = cfg.bagian[bi], r = (st.rows[bi] || [])[ri]; if (!r) return;
    const vals = {}; b.kolom.forEach(k => { vals[k.k] = r[k.k] ?? ''; });
    let item; try { item = M.katItem(cfg, b.judul, vals); } catch (er) { toast(esc(er.message), 'bahaya'); return; }
    el.disabled = true;
    try {
      const lama = r._cid && FL.katalog.find(z => z.id === r._cid);
      if (lama) { await C().tulisDB(() => { Object.assign(lama, item); }, () => FL.katalog.some(z => z.id === lama.id)); toast('Item di katalog diperbarui. Tarif ini jadi referensi untuk penawaran berikutnya.'); }
      else { const d = await simpanKatalog({ lini: cfg.katLini || cfg.key, ...item }); r._cid = d.id; toast('Item disimpan ke katalog. Tarifnya jadi referensi kalau item yang sama dipakai lagi.'); }
    } catch (er) { toast(`<b>Gagal menyimpan item.</b> ${esc(er.message)}`, 'bahaya'); }
    el.disabled = false; gambarUlang(); return;
  }
  if (a === 'ff-simpan-item') {
    const [bi, ri] = String(x).split('.').map(Number), b = susunFF(st)[bi], r = b && b.rows[ri]; if (!r) return;
    const nama = namaFF(st, r, st.jenis === 'intl').trim(); if (!nama) return toast('Isi nama item dulu sebelum menyimpan ke katalog.', 'bahaya');
    el.disabled = true;
    try { await simpanKatalog({ lini: cfg.katLini || cfg.key, grup: 'ABC'[b.def] || 'A', nama, satuan: r.satuan || 'Per Shipment', cur: r.cur || 'IDR', label: nama }); toast('Item disimpan ke katalog. Muncul sebagai saran nama di penawaran berikutnya.'); }
    catch (er) { toast(`<b>Gagal menyimpan item.</b> ${esc(er.message)}`, 'bahaya'); }
    el.disabled = false; gambarUlang(); return;
  }
  if (a === 'ff-blok-hapus') {
    const b = susunFF(st)[+x]; if (!b) return;
    if (b.rows.some(r => num(r.tarif) > 0) && !(await konfirmasiFL({ judul: 'Hapus blok?', isi: `Blok “${esc(judulFF(b, st.jenis === 'intl'))}” beserta barisnya dihapus dari penawaran ini.`, aksi: 'Hapus blok', bahaya: true }))) return;
  }
  if (a === 'nm-ubah') { UI.ubahBaris = String(x); gambarUlang(); setTimeout(() => { const i = document.querySelector('#fl-root [data-flblok]'); if (i) { i.focus(); i.select(); } }, 0); return; }
  if (a === 'nm-selesai') { UI.ubahBaris = null; gambarUlang(); return; }
  if (a === 'bag-hapus') {
    const lab = M.labelBlok ? (M.labelBlok(cfg, x) || x) : x;
    if (!(await konfirmasiFL({ judul: 'Hapus blok?', isi: `Blok “${esc(lab)}” disembunyikan: tidak tampil di formulir dan PDF. Isiannya tetap tersimpan sampai kamu menampilkannya lagi.`, aksi: 'Hapus blok', bahaya: true }))) return;
    (st.off = st.off || {})[x] = true; gambarUlang(); return;
  }
  if (a === 'min-buka') { UI.minBuka = UI.minBuka === String(x) ? null : String(x); gambarUlang(); return; }
  if (a === 'min-pilih' || a === 'min-simpan' || a === 'min-otomatis') {
    if (!masterAkun()) return;
    const [id, pilihan] = String(x).split('|'); let sp;
    if (id.startsWith('dst~')) { const [, bk, ri, kl] = id.split('~'), r = ((st.bodies[bk] || {}).rows || [])[+ri]; sp = r && minDstSpek(r, kl); }
    else { const [bi, ri, kk] = id.split('.'), bg = cfg.bagian[+bi], r = bg && (cfg.resolusi ? cfg.resolusi(st.rows[+bi] || []) : (st.rows[+bi] || []))[+ri], k = bg && bg.kolom.find(z => z.k === kk); if (!r || !k) return; sp = minSpek(cfg, bg, r, k); }
    if (!sp) return;
    let nilai = null;
    if (a === 'min-pilih') nilai = Math.round(Number(pilihan));
    else if (a === 'min-simpan') { const inp = root.querySelector(`[data-flmin="${CSS.escape(id)}"]`); nilai = Math.round(num(inp && inp.value)); if (!(nilai > 0)) { toast('Isi tarif minimum dengan angka lebih dari 0, atau pilih Otomatis.', 'bahaya'); return; } }
    el.disabled = true;
    try { await C().simpanTarifMin(cfg.liniKey, kunciMin(sp.nama, sp.dim), nilai); }
    catch (er) { toast(`<b>Gagal menyimpan tarif minimum.</b> ${esc(er.message)}`, 'bahaya'); el.disabled = false; return; }
    UI.minBuka = null; gambarUlang(); toast(nilai ? 'Tarif minimum tersimpan untuk semua akun.' : 'Tarif minimum kembali otomatis (modal tertinggi).'); return;
  }
  if (a === 'bag-pulih') { if (st.off) delete st.off[x]; gambarUlang(); return; }
  if (a === 'kat-buka') { UI.tambah = el.dataset.flg; gambarUlang(); const f = root.querySelector('[data-flkat] input'); if (f) f.focus(); return; }
  if (a === 'kat-batal') { UI.tambah = null; gambarUlang(); return; }
  if (a === 'kat-simpan') {
    const g = el.dataset.flg, v = ambilFormKatalog(root, g); let item;
    try { item = M.katItem(cfg, g, v); } catch (er) { toast(esc(er.message), 'bahaya'); return; }
    el.disabled = true;
    try { await simpanKatalog({ lini: cfg.katLini || cfg.key, ...item }); toast('Layanan tersimpan di katalog server dan bisa dipakai lagi di penawaran berikutnya.'); UI.tambah = null; UI.addTipe = false; if (M.setelahSimpanKatalog) M.setelahSimpanKatalog(st); }
    catch (er) { toast(`<b>Gagal menyimpan layanan.</b> ${esc(er.message)}`, 'bahaya'); el.disabled = false; return; }
    gambarUlang(); return;
  }
  if (a === 'kat-hapus') {
    const ok = C().konfirmasi ? await C().konfirmasi({ judul: 'Hapus dari katalog?', isi: 'Layanan ini dihapus dari katalog server untuk semua penawaran berikutnya. Penawaran yang sudah terbit tidak berubah.', aksi: 'Hapus', bahaya: true }) : confirm('Hapus layanan ini dari katalog?');
    if (!ok) return;
    try { await hapusKatalog(x); if (M.hapusKatalog) M.hapusKatalog(st, cfg, x); toast('Layanan dihapus dari katalog.'); } catch (er) { toast(`<b>Gagal menghapus.</b> ${esc(er.message)}`, 'bahaya'); return; }
    gambarUlang(); return;
  }
  const ubah = (cfg.aksiKhusus && cfg.aksiKhusus(a, x, st)) || (M.aksi && M.aksi(a, x, st, cfg, root, el.dataset.flg));
  if (ubah) gambarUlang();
}
async function tambahFoto(inp, st) {
  const path = inp.dataset.flfoto, maks = (st.ver === 2 && 'cool' in st) || inp.dataset.flj ? 6 : 12, arr = getPath(st, path) || setPath(st, path, []) || getPath(st, path), files = [...(inp.files || [])].slice(0, maks - arr.length);
  if (!files.length) { if ((inp.files || []).length) toast(`Maksimal ${maks} foto per galeri.`, 'bahaya'); return; }
  toast('Memproses foto…');
  for (const f of files) { try { arr.push({ src: await perkecil(f), ket: f.name.replace(/\.[a-z0-9]+$/i, ''), ...(maks === 6 ? { judul: f.name.replace(/\.[a-z0-9]+$/i, ''), ket: '' } : {}) }); } catch (er) { toast(`${esc(f.name)}: ${esc(er.message)}`, 'bahaya'); } }
  gambarUlang();
}
})();

/* HP: setiap sel tabel isian diberi label dari judul kolom, agar tampil sebagai kartu (lihat tambahan.css) */
const labelTabelHp = root => root.querySelectorAll('.fl-tbl table').forEach(t => {
  const hs = [...t.querySelectorAll('thead th')].map(th => th.textContent.trim());
  t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => {
    if (td.tagName === 'TD' && td.colSpan === 1 && !td.hasAttribute('data-label') && hs[i]) td.setAttribute('data-label', hs[i]);
  }));
});
if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
  let jadwal = false;
  new MutationObserver(() => { if (jadwal) return; jadwal = true; requestAnimationFrame(() => { jadwal = false; labelTabelHp(document); }); }).observe(document.body, { childList: true, subtree: true });
}
