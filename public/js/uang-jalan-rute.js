// Panel "Rute" Kalkulator Uang Jalan: jarak, tol, dan peta jalur dari Google Routes (callable hitungRuteUJ). Desktop = panel kanan, HP = lembar bawah.
// Asal dan tujuan = dua pin yang bisa digeser/klik-pindah; sesudah pin berhenti, alamat diperbarui dan rute dihitung ulang dari koordinat pin.
import { ikon } from "./ikon.js";
import { e, $, toast, bukaLayer, tutupLayer } from "./ui.js";
import { armadaDari, rp, pecahRute, golArmada, faktorGol, tolDipakai, jarakPP, durasiTeks, decodePolyline } from "./uang-jalan-hitung.js";
import { petaPin, alamatIkutPin, panggil } from "./peta-pin.js";

const kmTeks = (v) => String(Math.round(v * 10) / 10).replace(".", ",");

/** r = baris kalkulator, peng = pengaturan UJ, terapkan({ jarak, tol|null }) mengisi baris. */
export function bukaRute({ r, peng, terapkan }) {
  const p = pecahRute(r.rute), a = armadaDari(r.armada), gol = golArmada(r.armada, peng), fk = faktorGol(gol, peng);
  let hasil = null, sibuk = false, pk = null, tmr = 0, ll = {}, seq = 0, perluUlang = false; // seq: nomor posisi pin terakhir; respons bernomor lama dibuang
  const kolom = (id, judul, nilai) => `<div class="mr-f"><label for="ujr-${id}"><span>${judul}</span></label><div class="ujm-in"><input id="ujr-${id}" value="${e(nilai)}" autocomplete="off" placeholder="Alamat atau lokasi"></div><p class="mr-hint ujr-saran" id="ujr-s${id}" hidden></p></div>`;
  const el = bukaLayer(`<header class="mr-panel__kepala"><div><h2>Rute: <span id="ujr-judul">${e(p.pickup || "…")} → ${e(p.tujuan || "…")}</span></h2><p class="mr-sub">Jarak dan tol dari Google Maps. Geser pin A/B atau klik peta untuk memilih titik.</p></div><button class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup")}</button></header>
    <div class="mr-panel__isi"><div class="mr-form ujr-form">${kolom("asal", "Asal", p.pickup)}${kolom("tujuan", "Tujuan", p.tujuan)}</div>
      <button type="button" class="mr-btn mr-btn--utama ujr-hitung" id="ujr-hitung">${ikon("pin", 15)}Hitung</button>
      <div class="ujr-peta" id="ujr-peta" role="application" aria-label="Peta jalur rute"><p class="ujr-pesan">Isi asal dan tujuan, lalu tekan Hitung.</p></div><div id="ujr-rinci"></div></div>
    <footer class="mr-panel__kaki"><button type="button" class="mr-btn" data-aksi="tutup-layer">Tutup</button><button type="button" class="mr-btn mr-btn--utama" id="ujr-terapkan" disabled>Terapkan ke baris</button></footer>`, { lebar: "rute", onTutup: () => { clearTimeout(tmr); perluUlang = false; seq++; if (pk) pk.hapus(); pk = null; } });
  const alamat = { asal: alamatIkutPin({ input: $("#ujr-asal", el), saran: $("#ujr-sasal", el) }), tujuan: alamatIkutPin({ input: $("#ujr-tujuan", el), saran: $("#ujr-stujuan", el) }) };
  const rinci = () => {
    if (!hasil) return "";
    const tol = tolDipakai(hasil.tolGol1, r.armada, peng), baris = (k, v, kls = "") => `<div class="ujk-sr ${kls}"><span>${k}</span><b>${v}</b></div>`;
    return baris("Jarak sekali jalan", `${e(kmTeks(hasil.jarakKm))} km · ${e(durasiTeks(hasil.durasiMenit))}`) + baris("Jarak PP (×2)", `${jarakPP(hasil.jarakKm)} km`)
      + (hasil.tolGol1 === 0 ? baris("Tol", "Bebas tol · Rp0", "ujk-sr--t") : hasil.tolGol1 === null || hasil.tolGol1 === undefined ? `<p class="mr-hint ujr-info">Google tidak memberi tarif tol untuk rute ini — isi manual. Hanya jarak yang diterapkan.</p>`
        : baris("Tol (Gol I, Google)", rp(hasil.tolGol1)) + `<div class="ujk-sr ujr-faktor"><span>Faktor ${e(a ? a.pendek : r.armada)} = Gol ${gol} ×${e(String(fk).replace(".", ","))} · PP ×2</span></div>` + baris("Tol dipakai", rp(tol), "ujk-sr--t"));
  };
  const tampil = () => { $("#ujr-rinci", el).innerHTML = rinci(); $("#ujr-terapkan", el).disabled = !hasil; $("#ujr-judul", el).textContent = `${$("#ujr-asal", el).value.trim() || "A"} → ${$("#ujr-tujuan", el).value.trim() || "B"}`; };
  const panggilRute = async (data) => { // true = hasil dipakai, false = gagal, null = basi (pin sudah bergeser lagi)
    if (sibuk) return false; sibuk = true; const no = seq, b = $("#ujr-hitung", el); b.disabled = true; b.textContent = "Menghitung…"; $("#ujr-terapkan", el).disabled = true;
    try { const h = await panggil("hitungRuteUJ", data); if (no !== seq) return null; if (!h || !(h.jarakKm > 0)) throw new Error("Hasil rute kosong."); hasil = h; return true; }
    catch (er) { if (no !== seq) return null; hasil = null; toast(`<b>Rute belum bisa dihitung.</b><br>${e(er.message || er.code || er)}`, "bahaya"); return false; }
    finally { sibuk = false; b.disabled = false; b.innerHTML = `${ikon("pin", 15)}Hitung`; if (perluUlang) { perluUlang = false; setTimeout(hitungPin, 0); } }
  };
  const hitungPin = async () => { // rute dari posisi pin terakhir; bila sedang menghitung, diulang sesudahnya
    if (!el.isConnected) return; if (sibuk) { perluUlang = true; return; }
    const ok = await panggilRute({ asal: $("#ujr-asal", el).value.trim(), tujuan: $("#ujr-tujuan", el).value.trim(), asalLL: ll.asal, tujuanLL: ll.tujuan });
    if (ok === null) return; if (ok && pk) pk.setGaris(decodePolyline(hasil.polyline)); tampil();
  };
  const geser = (id, lat, lng) => { // id: "asal" | "tujuan"
    ll[id] = { lat, lng }; seq++; alamat[id].geser(lat, lng); clearTimeout(tmr); tmr = setTimeout(hitungPin, 700);
  };
  $("#ujr-hitung", el).onclick = async () => {
    const asal = $("#ujr-asal", el).value.trim(), tujuan = $("#ujr-tujuan", el).value.trim();
    if (!asal || !tujuan) return toast("Isi asal dan tujuan rute.", "bahaya");
    if (!(await panggilRute({ asal, tujuan }))) return tampil();
    alamat.asal.bersih(); alamat.tujuan.bersih(); tampil();
    const t = decodePolyline(hasil.polyline), n = $("#ujr-peta", el); n.innerHTML = ""; if (pk) pk.hapus();
    ll = t.length > 1 ? { asal: { lat: t[0][0], lng: t[0][1] }, tujuan: { lat: t[t.length - 1][0], lng: t[t.length - 1][1] } } : {};
    pk = await petaPin(n, { pins: t.length > 1 ? [{ id: "asal", label: "A", lat: ll.asal.lat, lng: ll.asal.lng }, { id: "tujuan", label: "B", lat: ll.tujuan.lat, lng: ll.tujuan.lng }] : [], garis: t, onGeser: geser });
  };
  $("#ujr-terapkan", el).onclick = () => { if (!hasil) return; const tol = tolDipakai(hasil.tolGol1, r.armada, peng); tutupLayer(); terapkan({ jarak: jarakPP(hasil.jarakKm), tol, tolGol1: hasil.tolGol1, polyline: hasil.polyline, jarakKm: hasil.jarakKm }); };
}
