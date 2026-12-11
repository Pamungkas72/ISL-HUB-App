// Fungsi murni Biaya sistem (tanpa Firebase): delta Budget, sisa saldo, prakiraan habis, status, keputusan notifikasi, porsi layanan, validasi. Diuji tests/unit/biaya-inti.test.js.
const A = require("./absensi-inti");

const MIN_TOPUP = 10000, ACUAN_PERSEN = 0.1, BATAS_WASPADA = 14, BATAS_BAHAYA = 7, RATA_HARI = 7, GRAFIK_HARI = 42, KURS_PERKIRAAN = 16500;
const TERLAMBAT_MS = 48 * 3600e3;
const URUT = { kosong: 0, aman: 1, waspada: 2, bahaya: 3 };
class GalatInput extends Error {}
const { tanggalWib, tanggalSah, tambahHari } = A;

/** Delta biaya dari payload Budget. Biaya per bulan hanya naik (perBulan[bulan] = maks), jadi pesan lama/terlambat/ulang tidak menambah dobel.
 *  kum.bulan hanya maju; perBulan dipangkas ke 3 bulan terakhir. awal = kumulatif kosong (pesan pertama). */
function deltaBiaya(payload, kum) {
  const p = payload || {}, biaya = Number(p.costAmount), bulan = String(p.costIntervalStart || "").slice(0, 7);
  if (!Number.isFinite(biaya) || biaya < 0 || !/^\d{4}-\d{2}$/.test(bulan)) throw new GalatInput("Payload Budget tidak valid.");
  const k = kum || {}, per = { ...(k.perBulan || (k.bulan ? { [k.bulan]: k.biayaBulanTerakhir || 0 } : {})) };
  const lalu = per[bulan] || 0, delta = Math.max(0, biaya - lalu);
  per[bulan] = Math.max(lalu, biaya);
  const kunci = Object.keys(per).sort().slice(-3), perBulan = {}; kunci.forEach((x) => { perBulan[x] = per[x]; });
  const bulanKini = !k.bulan || bulan > k.bulan ? bulan : k.bulan;
  return { bulan, delta, biayaBulan: per[bulan], perBulan, bulanKini, biayaBulanKini: perBulan[bulanKini] ?? per[bulan], mataUang: p.currencyCode || "IDR", awal: !k.bulan && !k.perBulan };
}
/** Pesan pertama: sebar biaya bulan berjalan merata hari 1..hari ini (total kumulatif per hari) agar rata 7 hari tidak melonjak. */
function sebarAwal(biayaBulan, bulan, hariIni) {
  if (hariIni.slice(0, 7) !== bulan) return { [hariIni]: biayaBulan };
  const n = +hariIni.slice(8), h = {};
  for (let i = 1; i <= n; i++) h[`${bulan}-${String(i).padStart(2, "0")}`] = Math.round(biayaBulan * i / n * 100) / 100;
  return h;
}

/** Total kumulatif pada tanggal (entri terakhir <= tgl); 0 bila belum ada. harian: { 'YYYY-MM-DD': total }. */
function totalPada(harian, tgl) {
  let t = null, hasil = 0;
  for (const k of Object.keys(harian || {})) if (k <= tgl && (t === null || k > t)) { t = k; hasil = harian[k]; }
  return hasil;
}
/** Rata-rata biaya harian 7 hari: (total hari ini - total 7 hari lalu) / 7. */
function rataHarian(harian, hariIni) { return Math.max(0, totalPada(harian, hariIni) - totalPada(harian, tambahHari(hariIni, -RATA_HARI))) / RATA_HARI; }
/** Hari tersisa (dibulatkan ke bawah) dan tanggal habis (WIB). rata 0 -> null ("> 90 hari" di tampilan). */
function prakiraHabis(sisa, rata, hariIni) {
  if (!(rata > 0)) return { hariHabis: null, tglHabis: null };
  const h = sisa <= 0 ? 0 : Math.floor(sisa / rata);
  return { hariHabis: h, tglHabis: tambahHari(hariIni, h) };
}
/** Acuan 10%: nominal top up terakhir (tgl >= saldo awal), atau saldo awal bila belum ada. topups: [{tgl,nominal,dibuat?}]. */
function acuanSaldo(saldoAwal, saldoAwalTgl, topups) {
  const t = (topups || []).filter((x) => !saldoAwalTgl || x.tgl >= saldoAwalTgl).sort((a, b) => (a.tgl === b.tgl ? (a.dibuat || 0) - (b.dibuat || 0) : a.tgl < b.tgl ? -1 : 1));
  return t.length ? t[t.length - 1].nominal : saldoAwal;
}
/** Status: kosong (saldo awal belum diisi) / aman / waspada (< 14 hari) / bahaya (< 7 hari, sisa < 10% acuan, atau habis). */
function statusSaldo({ saldoAwal, sisa, hariHabis, acuan, sebelum }) {
  if (saldoAwal === null || saldoAwal === undefined) return "kosong";
  let s = "aman";
  if (sisa <= 0 || (hariHabis !== null && hariHabis < BATAS_BAHAYA) || sisa < ACUAN_PERSEN * (acuan || 0)) s = "bahaya";
  else if (hariHabis !== null && hariHabis < BATAS_WASPADA) s = "waspada";
  // histeresis turun: Bahaya->Waspada butuh >= 8 hari dan >= 12% acuan; Waspada->Aman butuh >= 15 hari (cegah ayunan di sekitar batas)
  if (sebelum === "bahaya" && s !== "bahaya" && !((hariHabis === null || hariHabis >= 8) && sisa >= 0.12 * (acuan || 0))) s = "bahaya";
  if (s === "aman" && (sebelum === "waspada" || sebelum === "bahaya") && !(hariHabis === null || hariHabis >= 15)) s = "waspada";
  return s;
}
/** Keputusan notifikasi. harian=true hanya dari pengecekan 08.00. jenis: naik | ulang | aman | null; statusBaru = nilai statusTerkirim yang disimpan (null = tidak diubah). */
function keputusanNotif({ status, statusTerkirim, statusTerkirimPada, terkirimPerStatus, nowMs, harian }) {
  const lalu = statusTerkirim || "aman";
  if (status === "kosong") return { kirim: false, jenis: null, statusBaru: null };
  const hariIni = tanggalWib(nowMs), sudah = (terkirimPerStatus || {})[status] && tanggalWib(terkirimPerStatus[status]) === hariIni; // anti-spam: status yang sama maks 1x per hari WIB
  if (URUT[status] > URUT[lalu]) return sudah ? { kirim: false, jenis: null, statusBaru: status } : { kirim: true, jenis: "naik", statusBaru: status };
  if (status === "aman" && lalu !== "aman") return sudah ? { kirim: false, jenis: null, statusBaru: status } : { kirim: true, jenis: "aman", statusBaru: "aman" };
  if (status === "bahaya" && harian && (!statusTerkirimPada || tanggalWib(statusTerkirimPada) !== hariIni)) return { kirim: true, jenis: "ulang", statusBaru: "bahaya" };
  return { kirim: false, jenis: null, statusBaru: status !== statusTerkirim ? status : null }; // turun ke waspada: dicatat tanpa kirim
}

// Harga perkiraan (USD) per satuan pemakaian; hanya untuk membagi total resmi Google, bukan tagihan.
const HARGA = { baca: 0.06 / 1e5, tulis: 0.18 / 1e5, hapus: 0.02 / 1e5, panggilan: 0.4 / 1e6, storageGb: 0.026, hostingGb: 0.15 };
/** Porsi rupiah per layanan dari pemakaian x harga; jumlah semua porsi (termasuk lainnya) = biayaBulan. */
function porsiLayanan(pem, biayaBulan, mataUang) {
  const p = pem || {}, n = (x) => (Number.isFinite(x) && x > 0 ? x : 0), kurs = (mataUang || "IDR") === "IDR" ? KURS_PERKIRAAN : 1;
  const fs = p.firestore || {}, est = {
    firestore: (n(fs.baca) * HARGA.baca + n(fs.tulis) * HARGA.tulis + n(fs.hapus) * HARGA.hapus) * kurs,
    fungsi: n((p.fungsi || {}).panggilan) * HARGA.panggilan * kurs,
    storage: n((p.storage || {}).gb) * HARGA.storageGb * kurs,
    hosting: n((p.hosting || {}).gb) * HARGA.hostingGb * kurs,
  };
  const total = Math.max(0, Number(biayaBulan) || 0), jml = Object.values(est).reduce((a, b) => a + b, 0), skala = jml > total && jml > 0 ? total / jml : 1;
  const hasil = {}; let dipakai = 0;
  for (const k of Object.keys(est)) { hasil[k] = Math.round(est[k] * skala); dipakai += hasil[k]; }
  hasil.lainnya = Math.max(0, Math.round(total) - dipakai);
  return hasil;
}

/** Jumlah titik deret waktu Cloud Monitoring (semua deret). mode 'total' = jumlah semua titik; 'terakhir' = jumlah nilai titik terbaru tiap deret. */
function jumlahDeret(json, mode) {
  let jml = 0;
  for (const s of (json && json.timeSeries) || []) {
    const pts = s.points || []; if (!pts.length) continue;
    const nilai = (pt) => Number((pt.value || {}).int64Value ?? (pt.value || {}).doubleValue ?? 0) || 0;
    if (mode === "terakhir") jml += nilai(pts.reduce((a, b) => ((b.interval || {}).endTime > (a.interval || {}).endTime ? b : a)));
    else jml += pts.reduce((a, pt) => a + nilai(pt), 0);
  }
  return jml;
}

/** Ringkas lengkap dari sumber data. awal: {saldoAwal,saldoAwalTgl,saldoAwalOleh,totalAwal}; harian: {tgl:total}; topups: [{tgl,nominal,dibuat}]. */
function hitungRingkas({ awal, total, harian, topups, biayaBulan, hariIni, sebelum }) {
  const a = awal || {}, ada = a.saldoAwal !== null && a.saldoAwal !== undefined;
  const sah = (topups || []).filter((x) => !a.saldoAwalTgl || x.tgl >= a.saldoAwalTgl);
  const totalTopup = sah.reduce((s, x) => s + x.nominal, 0), biayaSejakAwal = ada ? Math.max(0, total - (a.totalAwal || 0)) : 0;
  const sisa = ada ? a.saldoAwal + totalTopup - biayaSejakAwal : null, rata = rataHarian(harian, hariIni);
  const { hariHabis, tglHabis } = ada ? prakiraHabis(sisa, rata, hariIni) : { hariHabis: null, tglHabis: null };
  const acuan = ada ? acuanSaldo(a.saldoAwal, a.saldoAwalTgl, sah) : null;
  return { saldoAwal: ada ? a.saldoAwal : null, saldoAwalTgl: a.saldoAwalTgl || null, saldoAwalOleh: a.saldoAwalOleh || null, totalTopup, biayaSejakAwal, sisa, rataHarian: rata, hariHabis, tglHabis, acuan,
    status: statusSaldo({ saldoAwal: ada ? a.saldoAwal : null, sisa, hariHabis, acuan, sebelum }), biayaBulan };
}
/** Saldo akhir tiap hari selama 42 hari terakhir (mulai dari tanggal saldo awal): [{tgl, saldo}]. */
function grafikSaldo({ awal, harian, topups, hariIni }) {
  const a = awal || {}; if (a.saldoAwal === null || a.saldoAwal === undefined || !a.saldoAwalTgl) return [];
  const hasil = [];
  for (let i = GRAFIK_HARI - 1; i >= 0; i--) {
    const d = tambahHari(hariIni, -i); if (d < a.saldoAwalTgl) continue;
    const top = (topups || []).filter((x) => x.tgl >= a.saldoAwalTgl && x.tgl <= d).reduce((s, x) => s + x.nominal, 0);
    hasil.push({ tgl: d, saldo: a.saldoAwal + top - Math.max(0, totalPada(harian, d) - (a.totalAwal || 0)) });
  }
  return hasil;
}
/** 10 top up terbaru: [{tgl, nominal}]. */
const topupTerakhir = (topups) => [...(topups || [])].sort((a, b) => (a.tgl === b.tgl ? (b.dibuat || 0) - (a.dibuat || 0) : a.tgl < b.tgl ? 1 : -1)).slice(0, 10).map((x) => ({ tgl: x.tgl, nominal: x.nominal }));

const nominalSah = (n, min) => typeof n === "number" && Number.isInteger(n) && n >= min && n <= 1e12;
/** Tanggal YYYY-MM-DD sah dan tidak di masa depan (maks hari ini WIB). */
function cekTgl(tgl, nowMs) {
  if (!tanggalSah(tgl)) throw new GalatInput("Tanggal tidak valid.");
  if (tgl > tanggalWib(nowMs)) throw new GalatInput("Tanggal tidak boleh di masa depan.");
  return tgl;
}
const BUKTI = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}\.(jpg|jpeg|png|webp|pdf)$/; // huruf kecil, sama dengan storage.rules
/** Bukti harus path biaya_topup/{uid}/<nama> milik pemanggil. */
const buktiSah = (p, uid) => { const m = /^biaya_topup\/([^/]+)\/([^/]+)$/.exec(String(p || "")); return !!m && m[1] === uid && BUKTI.test(m[2]) && !m[2].includes(".."); };
function validasiTopup(d, uid, nowMs) {
  d = d || {};
  if (!nominalSah(d.nominal, MIN_TOPUP)) throw new GalatInput("Nominal minimal Rp 10.000, bilangan bulat.");
  const tgl = cekTgl(d.tgl, nowMs);
  if (d.bukti !== undefined && d.bukti !== null && d.bukti !== "" && !buktiSah(d.bukti, uid)) throw new GalatInput("Bukti tidak valid.");
  return { tgl, nominal: d.nominal, bukti: d.bukti || null };
}
function validasiSaldoAwal(d, nowMs) {
  d = d || {};
  if (!nominalSah(d.nominal, 0)) throw new GalatInput("Nominal tidak valid, harus bilangan bulat.");
  return { tgl: cekTgl(d.tgl, nowMs), nominal: d.nominal };
}
/** Data Budget terlambat > 48 jam (tampilan banner; tersedia di sini agar diuji). */
const budgetTerlambat = (diterimaMs, nowMs) => !!diterimaMs && nowMs - diterimaMs > TERLAMBAT_MS;

module.exports = { GalatInput, deltaBiaya, sebarAwal, totalPada, rataHarian, prakiraHabis, acuanSaldo, statusSaldo, keputusanNotif, porsiLayanan, jumlahDeret, hitungRingkas, grafikSaldo, topupTerakhir, validasiTopup, validasiSaldoAwal, buktiSah, budgetTerlambat, MIN_TOPUP, GRAFIK_HARI };
