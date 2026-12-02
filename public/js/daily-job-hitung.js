// Daily Job: aturan murni (tanpa tampilan/Firebase). Diuji di tests/unit/daily-job.test.js.
export const KATEGORI = ["Quotation", "RFQ", "Dokumen Kontrak", "DSR Projek", "Setup Project", "Monitoring Kasus", "Produk Administrasi", "Laporan", "Lainnya"]; // dari Excel Daily Report tim
export const STATUS = { baru: "Dikerjakan", proses: "Dikerjakan", tunggu: "Tertunda", selesai: "Selesai", batal: "Batal" };
export const PRIORITAS = { tinggi: "Tinggi", sedang: "Sedang", rendah: "Rendah" };
export const BOBOT = { 1: "Ringan", 2: "Sedang", 3: "Berat" };
export const SLOT_PENGINGAT = [9, 14, 17]; // jam WIB

export const hariIni = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);
const tgl = (s) => new Date(String(s).slice(0, 10) + "T00:00:00Z");
export const selisihHari = (a, b) => Math.round((tgl(a) - tgl(b)) / 864e5);
export const tambahHari = (s, n) => { const d = tgl(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const aktif = (j) => j.status !== "selesai" && j.status !== "batal";
export const terlambat = (j, now = hariIni()) => aktif(j) && !!j.tglTarget && j.tglTarget < now;
export const tepatWaktu = (j) => j.status === "selesai" && (!j.tglTarget || !j.tglSelesai || j.tglSelesai <= j.tglTarget);

/** Awal minggu (Senin) dari tanggal ISO. */
export const awalMinggu = (s) => { const w = (tgl(s).getUTCDay() + 6) % 7; return tambahHari(s, -w); };

/** Rentang [dari, sampai] untuk periode minggu/bulan/tahun pada tanggal acuan. */
export function rentang(periode, now = hariIni()) {
  if (periode === "minggu") { const a = awalMinggu(now); return [a, tambahHari(a, 6)]; }
  if (periode === "tahun") return [now.slice(0, 4) + "-01-01", now.slice(0, 4) + "-12-31"];
  const y = +now.slice(0, 4), m = +now.slice(5, 7), akhir = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [`${now.slice(0, 7)}-01`, `${now.slice(0, 7)}-${String(akhir).padStart(2, "0")}`];
}
export const dalam = (t, [dari, sampai]) => !!t && String(t).slice(0, 10) >= dari && String(t).slice(0, 10) <= sampai;

/** KPI satu periode: masuk = tglMasuk di rentang; selesai = tglSelesai di rentang; backlog = aktif per akhir periode. */
export function hitungKpi(jobs, r, now = hariIni()) {
  const masuk = jobs.filter((j) => dalam(j.tglMasuk, r));
  const selesai = jobs.filter((j) => j.status === "selesai" && dalam(j.tglSelesai, r));
  const tepat = selesai.filter(tepatWaktu).length;
  const lama = selesai.filter((j) => j.tglMasuk && j.tglSelesai).map((j) => Math.max(0, selisihHari(j.tglSelesai, j.tglMasuk)));
  const backlog = jobs.filter((j) => aktif(j) && (!j.tglMasuk || j.tglMasuk <= r[1]));
  const bobot = (l) => l.reduce((n, j) => n + (+j.bobot || 1), 0);
  return {
    masuk: masuk.length, selesai: selesai.length, tepat,
    persenTepat: selesai.length ? Math.round((tepat / selesai.length) * 100) : null,
    persenSelesai: masuk.length ? Math.round((selesai.filter((j) => dalam(j.tglMasuk, r)).length / masuk.length) * 100) : null,
    rataHari: lama.length ? Math.round((lama.reduce((a, b) => a + b, 0) / lama.length) * 10) / 10 : null,
    backlog: backlog.length, terlambat: backlog.filter((j) => terlambat(j, now)).length,
    bobotSelesai: bobot(selesai), bobotMasuk: bobot(masuk),
  };
}

/** Hitung per kunci (kategori, PIC): masuk, selesai, aktif, bobot selesai. */
export function per(jobs, kunci, r) {
  const m = new Map();
  const ambil = (k) => { k = k || "-"; if (!m.has(k)) m.set(k, { nama: k, masuk: 0, selesai: 0, aktif: 0, bobot: 0 }); return m.get(k); };
  jobs.forEach((j) => {
    const o = ambil(j[kunci]);
    if (dalam(j.tglMasuk, r)) o.masuk++;
    if (j.status === "selesai" && dalam(j.tglSelesai, r)) { o.selesai++; o.bobot += +j.bobot || 1; }
    if (aktif(j)) o.aktif++;
  });
  return [...m.values()].filter((o) => o.masuk || o.selesai || o.aktif).sort((a, b) => b.selesai + b.aktif - (a.selesai + a.aktif));
}

/** Deret per minggu (periode bulan/minggu) atau per bulan (tahun): masuk vs selesai. */
export function deret(jobs, r, periode) {
  const bin = periode === "tahun" ? (s) => s.slice(0, 7) : periode === "hari" ? (s) => s : (s) => awalMinggu(s);
  const kunci = new Set();
  for (let t = r[0]; t <= r[1]; t = tambahHari(t, periode === "tahun" ? 28 : 1)) kunci.add(bin(t));
  const d = new Map([...kunci].sort().map((k) => [k, { k, masuk: 0, selesai: 0 }]));
  jobs.forEach((j) => {
    if (dalam(j.tglMasuk, r)) { const o = d.get(bin(j.tglMasuk)); if (o) o.masuk++; }
    if (j.status === "selesai" && dalam(j.tglSelesai, r)) { const o = d.get(bin(j.tglSelesai)); if (o) o.selesai++; }
  });
  return [...d.values()];
}

/** Dokumen Firestore jadi objek job: id dokumen selalu menang atas field `id` di isi dokumen (impor lama menyimpan id "x12", yang membuat ubah/hapus menulis ke dokumen baru = duplikat). */
export const dariDok = (id, data) => ({ ...data, id });

/** Kunci urut "ditambahkan": hari job dicatat (dibuatPada, cadangan tglMasuk), lalu jam catat dari id buatan aplikasi ("dj" + waktu base36). Lebih besar = lebih baru. */
export const kunciTambah = (j) => { const m = /^dj([0-9a-z]{8})/.exec((j && j.id) || ""); return String((j && (j.dibuatPada || j.tglMasuk)) || "").slice(0, 10) + "|" + String(m ? parseInt(m[1], 36) : 0).padStart(14, "0"); };

/** Target otomatis job baru: tanggal masuk + hari kalender dari pengaturan kategori; null bila belum diatur. */
export const targetKategori = (peta, kat, masuk) => { const n = Math.round(+(peta || {})[kat]); return n > 0 && masuk ? tambahHari(masuk, n) : null; };
/** Rentang filter periode daftar job; null = semua periode. */
export function rentangDaftar(p, now = hariIni(), dari = "", sampai = "") {
  if (p === "mingguLalu") { const a = tambahHari(awalMinggu(now), -7); return [a, tambahHari(a, 6)]; }
  if (p === "rentang") return dari && sampai ? [dari, sampai] : null;
  return p === "minggu" || p === "bulan" || p === "tahun" ? rentang(p, now) : null;
}

/** Pengingat: terlambat, jatuh tempo hari ini, dan mulai dalam 7 hari. */
export function pengingat(jobs, now = hariIni()) {
  const a = jobs.filter(aktif);
  return {
    terlambat: a.filter((j) => terlambat(j, now)).sort((x, y) => x.tglTarget.localeCompare(y.tglTarget)),
    hariIni: a.filter((j) => j.tglTarget === now),
    segera: a.filter((j) => j.tglMulai && j.tglMulai > now && j.tglMulai <= tambahHari(now, 7)),
  };
}

/** Slot pengingat (jam 9/14/17 WIB) yang sudah lewat hari ini dan belum ditandai. Kembali kunci slot terbaru, atau null. */
export const akhirPekan = (d = new Date()) => ["Sat", "Sun"].includes(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", weekday: "short" }).format(d));
export function slotJatuhTempo(sudah, d = new Date()) {
  if (akhirPekan(d)) return null; // pengingat catat job hanya Senin sampai Jumat
  const jam = +new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false }).format(d) % 24;
  const lewat = SLOT_PENGINGAT.filter((s) => s <= jam);
  const s = lewat[lewat.length - 1];
  const k = s == null ? null : `${hariIni(d)}#${s}`;
  return k && !(sudah || []).includes(k) ? k : null;
}

/** Label sisa/lewat target untuk satu job. */
export function labelTarget(j, now = hariIni()) {
  if (j.status === "selesai") return { t: "Selesai " + (j.tglSelesai || "").slice(5).split("-").reverse().join("/"), k: "ok" };
  if (j.status === "batal") return { t: "Batal", k: "mu" };
  if (!j.tglTarget) return { t: "Tanpa target", k: "mu" };
  const s = selisihHari(j.tglTarget, now);
  return s < 0 ? { t: `Terlambat ${-s} hr`, k: "bahaya" } : s === 0 ? { t: "Hari ini", k: "warn" } : { t: `Sisa ${s} hr`, k: "" };
}

/* ---------- Import Excel (format "Input Tugas Harian": No, Tanggal Diberikan, PIC, Kategori Tugas, Customer / Project, Deskripsi Tugas, Deadline, Tanggal Selesai, Status Waktu, Bulan, Keterangan) ---------- */
export const isoTanggal = (v) => {
  if (v == null || v === "") return null;
  if (typeof v === "number") return v > 20000 ? new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10) : null;
  const t = String(v).trim(), a = /^(\d{4})-(\d{2})-(\d{2})/.exec(t), b = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/.exec(t);
  return a ? a[0] : b ? `${b[3]}-${b[2].padStart(2, "0")}-${b[1].padStart(2, "0")}` : null;
};
export const normKategori = (k) => { const t = String(k || "").trim(); if (!t) return "Lainnya"; if (/^setup project/i.test(t)) return "Setup Project"; if (/^lainnya/i.test(t)) return "Lainnya"; if (/^daily job/i.test(t)) return "Produk Administrasi"; return KATEGORI.find((x) => x.toLowerCase() === t.toLowerCase()) || t; };
/** Status, prioritas, dan bobot dari teks sel Excel (kosong atau tidak dikenal: null atau bawaan). */
export function normStatus(t) {
  const x = String(t || "").trim().toLowerCase(); if (!x) return null;
  if (/^(selesai|done|beres|closed?)$/.test(x)) return "selesai"; if (/^(batal|cancel(led)?|dibatalkan)/.test(x)) return "batal"; if (/^(baru|new)$/.test(x)) return "proses";
  if (/^menunggu|^pending|^hold|^tunggu|^tertunda/.test(x)) return "tunggu"; if (/^(dikerjakan|proses|on proses|berjalan|progress|in progress)$/.test(x)) return "proses"; return null;
}
export const normPrioritas = (t) => { const x = String(t || "").trim().toLowerCase(); return x === "tinggi" || x === "high" ? "tinggi" : x === "rendah" || x === "low" ? "rendah" : "sedang"; };
export const normBobot = (t) => { const x = String(t || "").trim().toLowerCase(); return /^(1|ringan)/.test(x) ? 1 : /^(3|berat)/.test(x) ? 3 : 2; };
const BUTUH_TUNGGU = /menunggu|menungu|approval|pending|pendding|\bacc\b|jadwal|respon/i;

/** baris: larik-larik sel lembar Excel (header:1). Mengembalikan {jobs, peringatan, dilewati}. id = x + nomor baris, jadi impor ulang menimpa, bukan menggandakan. */
export function petaExcel(baris) {
  const h = baris.findIndex((r) => (r || []).some((c) => /^tanggal diberikan$/i.test(String(c || "").trim())));
  if (h < 0) return { galat: 'Lembar tidak punya kolom "Tanggal Diberikan". Pakai lembar "Input Tugas Harian".' };
  const kol = {}; baris[h].forEach((c, i) => {
    const t = String(c || "").trim().toLowerCase();
    [["masuk", "tanggal diberikan"], ["pic", "pic"], ["kategori", "kategori"], ["customer", "customer"], ["desk", "deskripsi"], ["target", "deadline"], ["selesai", "tanggal selesai"], ["ket", "keterangan"]].forEach(([k, n]) => { if (t.startsWith(n) && kol[k] == null) kol[k] = i; });
    [["status", "status"], ["prio", "prioritas"], ["bobot", "bobot"]].forEach(([k, n]) => { if (t === n && kol[k] == null) kol[k] = i; }); // "Status Waktu" (kolom hitung Excel lama) tidak dipakai
  });
  const jobs = [], peringatan = []; let dilewati = 0;
  baris.slice(h + 1).forEach((r, i) => {
    const n = h + i + 2, v = (k) => (kol[k] == null || r[kol[k]] == null ? "" : String(r[kol[k]]).trim());
    if (!v("desk") && !v("customer") && !v("kategori")) { dilewati++; return; }
    if (/^contoh\b/i.test(v("desk")) || /^contoh\b/i.test(v("customer"))) { dilewati++; return; } // baris contoh di template
    const kategori = normKategori(v("kategori")), customer = v("customer"), judul = v("desk") || [kategori, customer].filter(Boolean).join(" – ");
    let masuk = isoTanggal(r[kol.masuk]); const target = isoTanggal(r[kol.target]), ket = v("ket"); let selesai = isoTanggal(r[kol.selesai]);
    if (!v("desk")) peringatan.push(`Baris ${n}: deskripsi kosong, judul memakai "${judul}".`);
    if (!v("pic")) peringatan.push(`Baris ${n} (${judul.slice(0, 40)}): PIC kosong.`);
    if (!target) peringatan.push(`Baris ${n} (${judul.slice(0, 40)}): deadline kosong, job tanpa target.`);
    if (!masuk) { masuk = selesai || target; peringatan.push(`Baris ${n} (${judul.slice(0, 40)}): tanggal diberikan kosong, memakai ${masuk || "hari impor"}.`); }
    let status = selesai ? "selesai" : BUTUH_TUNGGU.test(ket) ? "tunggu" : "proses";
    const st = normStatus(v("status")); if (v("status") && !st) peringatan.push(`Baris ${n} (${judul.slice(0, 40)}): status "${v("status")}" tidak dikenal, diabaikan.`);
    if (st) { status = st; if (st === "selesai" && !selesai) { selesai = hariIni(); peringatan.push(`Baris ${n} (${judul.slice(0, 40)}): status Selesai tanpa tanggal selesai, memakai hari ini.`); } if (st !== "selesai") selesai = null; }
    const catatan = ket && !/^done$/i.test(ket) ? [{ tgl: masuk || "", oleh: "Import Excel", teks: ket }] : [];
    jobs.push({ id: "x" + n, judul, kategori, customer, pic: v("pic"), deskripsi: "", tglMasuk: masuk, tglMulai: null, tglTarget: target, tglSelesai: selesai, status, prioritas: normPrioritas(v("prio")), bobot: normBobot(v("bobot")), file: [], tautan: [], catatan });
  });
  return { jobs, peringatan, dilewati };
}

/** Kategori yang tersedia: bawaan + semua kategori yang pernah dipakai job (termasuk kategori baru). */
export const daftarKategori = (jobs) => [...new Set([...KATEGORI, ...(jobs || []).map((j) => j.kategori).filter(Boolean)])];
/** Kategori satu kelompok: daftar yang diatur master (kel.kategori; bila belum ada, bawaan Excel) ditambah kategori job yang sudah disetujui. Job dengan ajuan kategori belum ikut. */
export const kategoriKel = (kel, jobs) => [...new Set([...(kel && Array.isArray(kel.kategori) ? kel.kategori : KATEGORI), ...(jobs || []).filter((j) => !j.kategoriAjuan).map((j) => j.kategori).filter(Boolean)])];
/** Peta target per kategori setelah nama diganti (gabung ke target kategori tujuan bila sudah ada). */
export const targetGantiNama = (peta, lama, baru) => { const p = { ...(peta || {}) }; if (lama in p) { if (!(baru in p)) p[baru] = p[lama]; delete p[lama]; } return p; };
/** Kategori setelah nama diganti: urutan tetap, tanpa ganda. */
export const daftarGantiNama = (daftar, lama, baru) => [...new Set(daftar.map((k) => (k === lama ? baru : k)))];
/** Kategori ketikan pengguna: spasi dirapikan; bila sama (tanpa beda huruf besar) dengan yang ada, pakai yang ada supaya tidak ganda. */
export const rapikanKategori = (t, ada) => { const k = String(t || "").replace(/\s+/g, " ").trim().slice(0, 40); return (ada || []).find((x) => x.toLowerCase() === k.toLowerCase()) || k; };

/* ---------- Dashboard performa (desain C) ---------- */
/** Periode pembanding: bulan/tahun kalender sebelumnya; selain itu rentang sama panjang tepat sebelumnya. */
export function rentangSebelum(periode, r) {
  if (periode === "bulan" || periode === "tahun") return rentang(periode, tambahHari(r[0], -1));
  const n = selisihHari(r[1], r[0]) + 1; return [tambahHari(r[0], -n), tambahHari(r[0], -1)];
}
/** Satuan sumbu grafik: harian untuk rentang pendek, mingguan untuk sampai ~4 bulan, bulanan di atasnya. */
export const modeBin = (r) => { const n = selisihHari(r[1], r[0]) + 1; return n <= 14 ? "hari" : n <= 125 ? "minggu" : "tahun"; };

/** Deret nilai per satuan sumbu untuk sparkline KPI: selesai, % tepat waktu, rata-rata hari, terlambat (menurut tanggal target). */
export function seriKpi(jobs, r, now = hariIni()) {
  const mode = modeBin(r), bin = mode === "tahun" ? (s) => s.slice(0, 7) : mode === "hari" ? (s) => s : awalMinggu;
  const kunci = deret([], r, mode).map((x) => x.k), per = new Map(kunci.map((k) => [k, { sel: 0, tepat: 0, hari: [], telat: 0 }]));
  jobs.forEach((j) => {
    if (j.status === "selesai" && dalam(j.tglSelesai, r)) { const o = per.get(bin(j.tglSelesai)); if (o) { o.sel++; if (tepatWaktu(j)) o.tepat++; if (j.tglMasuk) o.hari.push(Math.max(0, selisihHari(j.tglSelesai, j.tglMasuk))); } }
    if (j.tglTarget && dalam(j.tglTarget, r) && ((j.status === "selesai" && !tepatWaktu(j)) || terlambat(j, now))) { const o = per.get(bin(j.tglTarget)); if (o) o.telat++; }
  });
  let pt = 0, rt = 0; const out = { k: kunci, selesai: [], tepat: [], rata: [], telat: [] };
  kunci.forEach((k) => { const o = per.get(k); if (o.sel) pt = Math.round((o.tepat / o.sel) * 100); if (o.hari.length) rt = o.hari.reduce((a, b) => a + b, 0) / o.hari.length;
    out.selesai.push(o.sel); out.tepat.push(pt); out.rata.push(Math.round(rt * 10) / 10); out.telat.push(o.telat); });
  return out;
}

/** Jumlah kumulatif per hari dalam periode (sampai hari ini): masuk dan selesai. */
export function deretHarian(jobs, r, now = hariIni()) {
  const akhir = r[1] < now ? r[1] : now, hasil = []; let m = 0, s = 0;
  for (let t = r[0]; t <= akhir; t = tambahHari(t, 1)) {
    m += jobs.filter((j) => String(j.tglMasuk || "").slice(0, 10) === t).length;
    s += jobs.filter((j) => j.status === "selesai" && String(j.tglSelesai || "").slice(0, 10) === t).length;
    hasil.push({ k: t, masuk: m, selesai: s });
  }
  return hasil;
}

/** Usia job aktif sejak tanggal masuk: 0-3, 4-7, 8-14, lebih dari 14 hari. */
export function usiaBacklog(jobs, now = hariIni()) {
  const b = [["0–3 hr", 0], ["4–7 hr", 0], ["8–14 hr", 0], ["> 14 hr", 0]];
  jobs.filter(aktif).forEach((j) => { const u = j.tglMasuk ? Math.max(0, selisihHari(now, j.tglMasuk)) : 0; b[u <= 3 ? 0 : u <= 7 ? 1 : u <= 14 ? 2 : 3][1]++; });
  return b.map(([l, n]) => ({ l, n }));
}

/** Komposisi status: selesai di periode; job aktif dibagi terlambat, menunggu, dikerjakan. */
export function hitungStatus(jobs, r, now = hariIni()) {
  const a = jobs.filter(aktif);
  return { selesai: jobs.filter((j) => j.status === "selesai" && dalam(j.tglSelesai, r)).length, terlambat: a.filter((j) => terlambat(j, now)).length,
    tunggu: a.filter((j) => !terlambat(j, now) && j.status === "tunggu").length, proses: a.filter((j) => !terlambat(j, now) && j.status !== "tunggu").length };
}

/** Tabel performa per kunci (pic, kategori): KPI lengkap tiap baris. */
export function perDetail(jobs, kunci, r, now = hariIni()) {
  const m = new Map(); jobs.forEach((j) => { const k = j[kunci] || "-"; (m.get(k) || m.set(k, []).get(k)).push(j); });
  return [...m].map(([nama, l]) => ({ nama, ...hitungKpi(l, r, now) })).filter((o) => o.masuk || o.selesai || o.backlog).sort((a, b) => b.selesai + b.backlog - (a.selesai + a.backlog));
}

/** Pengelompokan Daftar job: kunci 'kategori' | 'pic' | 'status'. */
export function kelompokkan(jobs, mode, now = hariIni()) {
  const kunci = (j) => (mode === "status" ? STATUS[j.status] || "-" : j[mode === "pic" ? "pic" : "kategori"] || "-");
  const m = new Map(); jobs.forEach((j) => { const k = kunci(j); (m.get(k) || m.set(k, []).get(k)).push(j); });
  return [...m].map(([nama, l]) => ({ nama, jobs: l, telat: l.filter((j) => terlambat(j, now)).length, selesai: l.filter((j) => j.status === "selesai").length }))
    .sort((a, b) => b.telat - a.telat || b.jobs.length - a.jobs.length || a.nama.localeCompare(b.nama, "id"));
}

/** Poin penting laporan: kalimat otomatis dari angka periode. t: 'ok' | 'wn' | 'er'. lab = nama periode pembanding (mis. "September"). */
export function buatPoin({ k, pk, kat, usia, lab }) {
  const kom = (n) => String(n).replace(".", ","), poin = [];
  const dSel = pk && pk.selesai != null ? k.selesai - pk.selesai : null;
  poin.push({ t: dSel != null && dSel < 0 ? "wn" : "ok", teks: `${k.selesai} job selesai dari ${k.masuk} masuk${k.persenSelesai != null ? ` (${k.persenSelesai}%)` : ""}${dSel ? `, ${dSel > 0 ? "naik" : "turun"} ${Math.abs(dSel)} job dari ${lab}` : ""}.` });
  if (k.persenTepat != null) {
    const d = pk && pk.persenTepat != null ? k.persenTepat - pk.persenTepat : null;
    poin.push({ t: d != null && d <= -5 ? "er" : d != null && d < 0 ? "wn" : "ok", teks: `Ketepatan waktu ${k.persenTepat}%${d ? `, ${d > 0 ? "naik" : "turun"} ${Math.abs(d)} poin dari ${lab} (${pk.persenTepat}%)` : ""}.` });
  }
  if (k.rataHari != null) {
    const lama = kat.filter((o) => o.rataHari != null && o.rataHari >= 7).sort((a, b) => b.rataHari - a.rataHari).slice(0, 2);
    poin.push({ t: lama.length ? "wn" : "ok", teks: `Rata-rata penyelesaian ${kom(k.rataHari)} hari${lama.length ? `; paling lama ${lama.map((o) => `${o.nama} (${kom(o.rataHari)} hari)`).join(" dan ")}` : ""}.` });
  }
  const tua = usia && usia[3] ? usia[3].n : 0, tel = kat.filter((o) => o.terlambat > 0).sort((a, b) => b.terlambat - a.terlambat).slice(0, 2);
  poin.push(k.terlambat || tua ? { t: "er", teks: `${k.terlambat} job terlambat${tua ? ` dan ${tua} job aktif berusia lebih dari 14 hari` : ""}${tel.length ? `, terbanyak di ${tel.map((o) => o.nama).join(" dan ")}` : ""}.` } : { t: "ok", teks: "Tidak ada job terlambat atau berusia lebih dari 14 hari." });
  return poin;
}

/* ---------- Daftar job (desain C): masalah yang perlu ditindaklanjuti ---------- */
/** Jenis masalah satu job aktif: telat (lewat target), hari (target hari ini), tunggu (tertunda), tanpa (belum ada target). Job selesai/batal: kosong. */
export function masalahJob(j, now = hariIni()) {
  if (!aktif(j)) return [];
  const m = [];
  if (terlambat(j, now)) m.push("telat"); else if (j.tglTarget === now) m.push("hari");
  if (j.status === "tunggu") m.push("tunggu");
  if (!j.tglTarget) m.push("tanpa");
  return m;
}
export const perluTindakan = (j, now = hariIni()) => masalahJob(j, now).length > 0;

/** Teks ringkas untuk dibagikan (WhatsApp, salin): satu atau banyak job. */
export function teksBagikan(jobs, fmt = (s) => s || "-") {
  const satu = (j) => `*${j.judul}*\n${[j.kategori, j.customer].filter(Boolean).join(" · ")}\nPIC: ${j.pic || "-"} · Target: ${fmt(j.tglTarget)} · ${STATUS[j.status] || "-"}`;
  return jobs.length === 1 ? satu(jobs[0]) : `Daftar job (${jobs.length}):\n\n` + jobs.map((j, i) => `${i + 1}. ${satu(j)}`).join("\n\n");
}

/* ---------- Identitas login anggota tim (salinan functions/dailyjob-akun-util.js; harus sama) ---------- */
export const normalUsername = (s) => String(s || "").trim().toLowerCase();
export const usernameValid = (s) => /^[a-z0-9][a-z0-9._-]{2,29}$/.test(s) && !(/^[0-9.-]+$/.test(s) && s.replace(/\D/g, "").length >= 7); // angka saja terbaca nomor telepon (sama dengan server)
export function normalTelepon(s) {
  let d = String(s || "").replace(/[^0-9]/g, ""); if (!d) return "";
  if (d.startsWith("0")) d = "62" + d.slice(1); else if (d.startsWith("8")) d = "62" + d;
  return d.length >= 9 && d.length <= 15 ? d : "";
}
export const emailValid = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s || "").trim());
/** Kunci dokumen dj_login untuk masukan di halaman masuk: email, nomor telepon, atau username. */
export function kunciLogin(masukan) {
  const t = String(masukan || "").trim(); if (!t) return "";
  if (t.includes("@")) return "e_" + t.toLowerCase();
  const tel = /^[+0-9\s().-]+$/.test(t) ? normalTelepon(t) : "";
  return tel ? "p_" + tel : "u_" + normalUsername(t);
}
/** Kata sandi acak 10 karakter (tanpa huruf yang mudah tertukar) untuk akun baru atau reset. */
export function sandiAcak(rand = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n) {
  const h = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; return Array.from({ length: 10 }, () => h[rand(h.length)]).join("");
}

/* Awalan kode unit dari nama kelompok: huruf pertama + konsonan berikutnya (Star -> STR, Agora -> AGR); sama dengan functions/dailyjob-akun-util.js. */
export function awalanKelompok(nama) {
  const h = String(nama || "").normalize("NFD").toUpperCase().replace(/[^A-Z]/g, ""); if (!h) return "";
  const k = [h[0], ...[...h.slice(1)].filter((c) => !"AEIOU".includes(c))].join("").slice(0, 3);
  return k.length >= 3 ? k : (k + h.slice(1).replace(new RegExp(`[${k}]`, "g"), "")).slice(0, 3).padEnd(2, "X");
}
