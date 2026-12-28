// Pengurus Absensi: tab Lembur (persetujuan) dan Jaringan dan HP. Semua perubahan lewat callable absensiWifiAdmin (docs/kesepakatan/absensi-wifi.md).
import { e, toast } from "./ui.js";
import { db } from "./firebase-config.js";
import { collection, getDocs, query, where, limit, orderBy } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { K, panggil, urlBerkas } from "./absensi-admin-data.js";
import { tglPenuh, jamWib } from "./absensi-admin-hitung.js";

const L = { daftar: null, saring: "menunggu", galat: "" }, J = { data: null, galat: "" };
const galatMuat = (er) => (/permission/i.test(String(er && er.code)) ? "Data belum bisa dibaca: aturan atau izin belum sesuai." : "Data belum termuat. Periksa koneksi.");
const kartu = (isi) => `<section class="aa-detail">${isi}</section>`;
const ulang = `<p><button type="button" class="mr-btn mr-btn--utama" data-aa="w-ulang">Coba lagi</button></p>`;

export async function muatWifi(tab, gambar) {
  const tujuan = tab === "lembur" ? L : J; tujuan.galat = "";
  try {
    if (tab === "lembur") {
      // shortcut: saringan status dibatasi 500 tanpa urutan; pakai indeks status+tanggal saat data mendekati itu
      const kol = collection(db, "absensi_lembur"), s = await getDocs(L.saring === "semua" ? query(kol, orderBy("tanggal", "desc"), limit(100)) : query(kol, where("status", "==", L.saring), limit(500)));
      L.daftar = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
    } else J.data = await panggil("absensiWifiAdmin", { aksi: "lihat" });
  } catch (er) { console.error(er); tujuan.galat = galatMuat(er); }
  gambar();
}

const STATUS = { menunggu: ["Menunggu", "wn"], disetujui: ["Disetujui", "ok"], ditolak: ["Ditolak", "bd"] };
const jam = (m) => `${Math.floor(m / 60)}j ${m % 60}m`;
export function htmlLembur() {
  const pil = [["menunggu", "Menunggu"], ["disetujui", "Disetujui"], ["ditolak", "Ditolak"], ["semua", "Semua"]].map(([v, l]) => `<button type="button" class="aa-pil${L.saring === v ? " is-aktif" : ""}" data-aa="w-saring" data-v="${v}" aria-pressed="${L.saring === v}">${l}</button>`).join("");
  const isi = L.galat ? `<div class="mr-galat" role="alert">${L.galat}</div>${ulang}` : !L.daftar ? `<p class="mr-sub" role="status">Memuat…</p>` : !L.daftar.length ? `<div class="aa-kosong"><p>Belum ada pengajuan di sini.</p></div>` : `<div class="aa-wgrid">${L.daftar.map((d) => {
    const [l, w] = STATUS[d.status] || ["", "gr"], sendiri = d.uid === K.u.uid;
    const lamp = (d.lampiran || []).map((p) => `<button type="button" class="mr-btn aa-btn" data-aa="w-lampiran" data-path="${e(p)}" data-no-i18n>${e(p.split("/").pop())}</button>`).join("");
    const bukti = d.susulan ? `<span>Susulan</span> · <span data-no-i18n>${e(d.alasanSusulan)}</span>` : `<span>${d.wifi ? "WiFi kantor" : "Di luar WiFi kantor"}</span> · <span>${d.diZona ? "Di dalam zona" : "Di luar zona"}</span>`;
    return kartu(`<div class="aa-detail__h"><b data-no-i18n>${e(d.nama)}</b><span class="aa-st aa-st--${w}">${l}</span></div>
      <p class="aa-cat"><span>${e(tglPenuh(d.tanggal))}</span> · <span>${e(jamWib(d.mulai))}–${e(jamWib(d.pulang))}</span> · <span data-no-i18n>${jam(d.menit)}</span></p>
      <p data-no-i18n>${e(d.pekerjaan)}</p><p class="aa-cat"><span>Ditugaskan oleh</span>: <span data-no-i18n>${e(d.penugas)}</span></p><p class="aa-cat">${bukti}</p>
      <div class="aa-lamps">${lamp}</div>${d.status !== "menunggu" ? (d.catatanHrd ? `<p class="aa-cat"><span>Catatan</span>: <span data-no-i18n>${e(d.catatanHrd)}</span></p>` : "") : sendiri ? `<p class="aa-cat">Ini pengajuan Anda sendiri. Keputusannya diambil master atau HRD lain.</p>` : `<label class="mr-f"><span>Catatan HRD (wajib bila menolak)</span><input maxlength="300" autocomplete="off" data-w-cat></label><div class="aa-dua-btn"><button type="button" class="mr-btn aa-btn aa-btn--tolak" data-aa="w-tolak" data-id="${e(d.id)}">Tolak</button><button type="button" class="mr-btn mr-btn--utama aa-btn" data-aa="w-setuju" data-id="${e(d.id)}">Setujui</button></div>`}`);
  }).join("")}</div>`;
  return `<div class="aa-pils" role="group" aria-label="Saring pengajuan">${pil}</div>${isi}`;
}

const hpNama = (agen) => (/iPhone|iPad/.test(agen) ? "iPhone" : /Android/.test(agen) ? "Android" : "HP");
export function htmlWifi() {
  if (J.galat) return `<div class="mr-galat" role="alert">${J.galat}</div>${ulang}`;
  if (!J.data) return `<p class="mr-sub" role="status">Memuat…</p>`;
  const d = J.data;
  const jar = d.jaringan.map((j) => `<div class="aa-wr"><span><b data-no-i18n>${e(j.nama)}</b><small>${j.cocok ? "Anda sedang di jaringan ini" : `<span>Didaftarkan</span> <span>${e(tglPenuh(j.diubah.slice(0, 10)))}</span>`}</small></span><button type="button" class="mr-btn aa-btn" data-aa="w-hapus" data-id="${e(j.id)}">Hapus</button></div>`).join("") || `<p class="aa-cat">Belum ada jaringan. Absen WiFi belum berlaku sampai satu jaringan didaftarkan.</p>`;
  const hp = d.perangkat.map((h) => `<div class="aa-wr"><span><b data-no-i18n>${e(h.nama)}</b><small>${h.minta ? `<span>Minta ganti ke</span> <span>${hpNama(h.minta)}</span>` : hpNama(h.agen)}</small></span>${h.uid === K.u.uid ? "" : h.minta ? `<span class="aa-wr__a"><button type="button" class="mr-btn mr-btn--utama aa-btn" data-aa="w-hp" data-uid="${e(h.uid)}" data-v="setuju">Setujui</button><button type="button" class="mr-btn aa-btn" data-aa="w-hp" data-uid="${e(h.uid)}" data-v="tolak">Tolak</button></span>` : `<button type="button" class="mr-btn aa-btn" data-aa="w-hp" data-uid="${e(h.uid)}" data-v="lepas">Lepas</button>`}</div>`).join("") || `<p class="aa-cat">Belum ada HP terdaftar.</p>`;
  return `<div class="aa-wgrid">${kartu(`<h3>Jaringan kantor</h3><p class="aa-cat">Sambungkan HP atau laptop ke WiFi satu lantai, isi nama, lalu tekan tombol. Bila internet kantor berubah, daftarkan ulang dengan nama yang sama.</p><label class="mr-f"><span>Nama</span><input id="aa-wnama" maxlength="40" placeholder="Lantai 1" autocomplete="off"></label><button type="button" class="mr-btn mr-btn--utama aa-btn" data-aa="w-daftar">Daftarkan jaringan ini</button><p class="aa-cat"><span>Alamat internet Anda sekarang</span>: <span data-no-i18n>${e(d.ipSaya)}</span>. <span>Harus sama dengan hasil cek "what is my IP" di WiFi ini.</span></p>${jar}`)}${kartu(`<h3>HP karyawan</h3>${hp}`)}</div>`;
}

export async function aksiWifi(a, b, gambar) {
  if (a === "w-saring") { L.saring = b.dataset.v; L.daftar = null; gambar(); return muatWifi("lembur", gambar); }
  if (a === "w-ulang") return muatWifi(K.tab, gambar);
  if (a === "w-lampiran") return urlBerkas(b.dataset.path).then((u) => window.open(u, "_blank", "noopener")).catch(() => toast("Lampiran belum bisa dibuka", "bahaya"));
  let data;
  if (a === "w-daftar") { const nama = (document.getElementById("aa-wnama").value || "").trim(); if (!nama) return toast("Isi nama jaringan dulu.", "bahaya"); data = { aksi: "daftarJaringan", nama }; }
  else if (a === "w-hapus") data = { aksi: "hapusJaringan", id: b.dataset.id };
  else if (a === "w-hp") data = { aksi: "perangkat", uid: b.dataset.uid, putusan: b.dataset.v };
  else {
    const setuju = a === "w-setuju", catatan = b.closest(".aa-detail").querySelector("[data-w-cat]").value.trim();
    if (!setuju && !catatan) return toast("Isi catatan HRD dulu agar karyawan tahu alasan penolakan.", "bahaya");
    data = { aksi: "lembur", id: b.dataset.id, setuju, catatan };
  }
  b.disabled = true;
  try { await panggil("absensiWifiAdmin", data); toast("Tersimpan."); await muatWifi(K.tab, gambar); }
  catch (er) { b.disabled = false; toast(`<b>Belum tersimpan.</b> <span>${e(String(er.code || "").startsWith("functions/") ? er.message : "Periksa koneksi, lalu coba lagi.")}</span>`, "bahaya"); }
}
