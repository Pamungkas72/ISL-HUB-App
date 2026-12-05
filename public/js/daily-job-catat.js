// Form Catat order Tracking (desain C "baris ketuk", keputusan 47): HP = lembar bawah + "Pakai", desktop = grid 2 kolom. Data dibentuk daily-job-catat-hitung.js.
import { e, $, toast, bukaLayer, tutupLayer } from "./ui.js";
import { ikon } from "./ikon.js";
import { db } from "./firebase-config.js";
import { collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import * as C from "./daily-job-catat-hitung.js";
import { rinci } from "./daily-job-tracking-hitung.js";

export const bolehCatat = (S, kid) => C.bolehCatat({ kelola: S.kelola, uid: S.u.uid, kelompok: S.kelompok.find((k) => k.id === kid), anggota: S.kelompokSaya === kid });

const IK_KT = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" style="vertical-align:-3px"><rect x="3" y="6" width="18" height="12" rx="1"/><path d="M7 6v12M11 6v12M15 6v12M19 6v12"/></svg>';
const unik = (l) => [...new Set(l.filter(Boolean))].sort((a, b) => a.localeCompare(b, "id"));
const opsi = (l, v) => l.map((x) => `<option${String(x) === String(v) ? " selected" : ""}>${e(x)}</option>`).join("");
const dl = (id, l) => `<datalist id="${id}">${l.map((x) => `<option value="${e(x)}">`).join("")}</datalist>`;
const seg = (k, l, v, lab = (x) => x) => `<div class="ct-seg">${l.map((x) => `<button type="button" class="mr-chip${x === v ? " is-aktif" : ""}" data-ct="set" data-k="${k}" data-v="${e(x)}">${e(lab(x))}</button>`).join("")}</div>`;
const lab = (t, isi, kls = "") => `<label class="ct-lab ${kls}"><span>${t}</span>${isi}</label>`;
const labG = (t, isi) => `<div class="ct-lab" role="group" aria-label="${t}"><span>${t}</span>${isi}</div>`; // kelompok tombol: bukan <label>, supaya ketukan teks tidak menekan tombol pertama
const inp = (k, v, ekstra = "") => `<input data-k="${k}" value="${e(v)}" ${ekstra}>`;
const ambil = (o, jalur) => jalur.split(".").reduce((a, p) => (a == null ? a : a[p]), o);
const pasang = (o, jalur, v) => { const p = jalur.split("."), a = p.pop(); p.reduce((x, k) => x[k], o)[a] = v; };

/** Buka form Catat order. cx = { S, kelompokId, jobs, panggil(nama, data), tulisJob(doc) -> id, sudah(job) } dari daily-job.js. */
export function bukaCatat(cx) {
  const S = cx.S, kel = S.kelompok.find((k) => k.id === cx.kelompokId) || {}, kepala = (kel.kepala || []).includes(S.u.uid) || S.kelola, hari = cx.hari;
  const K = C.keadaanAwal(hari), jobs = cx.jobs || [], R = jobs.map(rinci);
  const lokasiL = unik(R.flatMap((r) => (r.titik || []).map((t) => t.nama))), vendorL = unik(R.map((r) => r.vendor).filter((v) => v && !/^internal$/i.test(v))), custL = unik(jobs.map((j) => j.customer));
  const consL = unik(R.map((r) => r.consignee)), depoL = unik(R.map((r) => r.depo)), yymm = C.yymmDari(hari);
  let buka = "", simpanLagi = false;
  const bawaanVendor = (v) => { const j = jobs.filter((x) => (rinci(x).vendor || "").toLowerCase() === v.trim().toLowerCase() && rinci(x).bayar).sort((a, b) => String(b.dibuatPada || "").localeCompare(String(a.dibuatPada || "")))[0]; return j ? rinci(j) : null; };

  const BARIS = [
    { id: "customer", ik: "🏢", judul: "Customer", isi: () => lab("Customer", `${inp("customer", K.customer, 'list="ct-cust" autocomplete="off"')}${dl("ct-cust", custL)}`) },
    { id: "tgl", ik: "📅", judul: "Tanggal muat · No. DO", kurang: "No. DO", isi: () => lab("Tanggal muat", inp("tgl", K.tgl, 'type="date"')) + lab("No. DO / surat jalan", `<div class="ct-brs"><input data-k="noDo" value="${e(K.noManual ? K.noDo : C.prefixNo(K, yymm) + "…")}" ${K.noManual ? "" : "readonly"} style="flex:1"><button type="button" class="mr-btn" data-ct="no">${K.noManual ? "Otomatis" : "Ubah"}</button></div><small>${K.noManual ? "Manual: ikuti nomor di surat jalan/dokumen yang ada." : "Otomatis: nomor urut diberikan saat disimpan, dicetak di surat jalan."}</small>`) },
    { id: "rute", ik: "📍", judul: "Rute", isi: () => `<div class="ct-lok">${[["pick", "Pick up", "Lokasi muat"], ["drop", "Drop", "Lokasi bongkar"]].map(([l, n, ph]) => `<div><b class="ct-bawaan">${n}</b>${K[l].map((v, i) => `<div class="ct-brs"><input data-k="${l}.${i}" value="${e(v)}" placeholder="${ph}" list="ct-lokl" autocomplete="off"><button type="button" class="mr-btn" data-ct="hapus" data-l="${l}" data-i="${i}" aria-label="Hapus"${K[l].length < 2 ? " disabled" : ""}>✕</button></div>`).join("")}${C.satuTitik(K) ? "" : `<button type="button" class="mr-btn" data-ct="tambah" data-l="${l}" style="justify-self:start">+ ${n}</button>`}</div>`).join("")}</div>${dl("ct-lokl", lokasiL)}` },
    { id: "barang", ik: "📦", judul: "Barang (dicetak di surat jalan)", opt: 1, hanya: "DS", isi: () => `${K.barang.map((b, i) => `<div class="ct-brg"><input data-k="barang.${i}.nama" value="${e(b.nama)}" placeholder="Nama barang"><input data-k="barang.${i}.qty" value="${e(b.qty)}" placeholder="Qty" inputmode="numeric"><input data-k="barang.${i}.satuan" value="${e(b.satuan)}" placeholder="Satuan"><button type="button" class="mr-btn" data-ct="hapus" data-l="barang" data-i="${i}" aria-label="Hapus"${K.barang.length < 2 ? " disabled" : ""}>✕</button></div>`).join("")}<button type="button" class="mr-btn" data-ct="tambah" data-l="barang" style="justify-self:start">+ Tambah barang</button>` },
    { id: "kontainer", ik: "🔲", judul: "Kontainer", hanya: "TR", isi: () => `<small>${K.kont.filter((x) => x.no.trim()).length ? "Party " + K.kont.filter((x) => x.no.trim()).length : "Per B/L"}</small>${K.kont.map((x, i) => `<div class="ct-kt${x.no && !C.barisKont(x).valid ? " salah" : ""}"><input class="ct-kt-no" data-k="kont.${i}.no" value="${e(x.no)}" placeholder="ABCU1234567" autocapitalize="characters" autocomplete="off"><input class="ct-kt-seal" data-k="kont.${i}.seal" value="${e(x.seal)}" placeholder="No. seal"><select data-k="kont.${i}.size">${opsi(["20", "40"], x.size)}</select><select data-k="kont.${i}.tipe">${opsi(C.TIPE_KT, x.tipe)}</select><label class="ct-dg" title="Barang berbahaya"><input type="checkbox" data-k="kont.${i}.dg"${x.dg ? " checked" : ""}> DG</label><button type="button" class="mr-btn" data-ct="hapus" data-l="kont" data-i="${i}" aria-label="Hapus"${K.kont.length < 2 ? " disabled" : ""}>✕</button><small class="ct-e">${x.no && !C.barisKont(x).valid ? "No. kontainer tidak valid (cek digit). Periksa lagi." : ""}</small></div>`).join("")}<div class="ct-brs"><button type="button" class="mr-btn" data-ct="tambah" data-l="kont">+ Kontainer</button><button type="button" class="mr-btn" data-ct="tempel">📋 Tempel dari Excel</button></div><div id="ct-tempel-w" hidden><small>Salin kolom No. container, Size, Type, BB dari Excel lalu tempel di sini</small><textarea id="ct-tempel" rows="4"></textarea></div>` },
    { id: "dokumen", ik: "📄", judul: "Dokumen dan consignee", hanya: "TR", isi: () => `${lab("Consignee (pemilik barang)", `${inp("consignee", K.consignee, 'list="ct-cons" autocomplete="off"')}${dl("ct-cons", consL)}`)}<div class="ct-g2">${lab("No. B/L", inp("bl", K.bl))}${lab("TPS asal", `<select data-k="tps">${opsi(C.TPS, K.tps)}</select>`)}</div><div class="ct-g2">${lab("No. DO pelayaran", inp("doPel", K.doPel))}${lab("Exp D.O", inp("expDo", K.expDo, 'type="date"'))}</div>${lab("Depo pemulangan", `${inp("depo", K.depo, 'list="ct-depo" placeholder="Depo MT" autocomplete="off"')}${dl("ct-depo", depoL)}`)}` },
    { id: "armada", ik: "🚚", judul: "Armada", isi: () => K.sub === "Trailer"
      ? labG("Armada", seg("trArmada", ["Trailer engkel", "Trailer tronton"], K.trArmada, (x) => x.replace("Trailer ", "").replace(/^./, (c) => c.toUpperCase()))) + labG("Jenis sasis", `${seg("sasis", C.SASIS, K.sasis)}${K.sasis === "Lainnya" ? inp("sasisX", K.sasisX, 'placeholder="Ketik jenis sasis"') : ""}`)
      : `<div class="ct-g2">${lab("Jenis kendaraan", `<select data-k="dsJenis">${opsi(C.JENIS_DS, K.dsJenis)}</select>`)}${lab("Tipe box", `<select data-k="dsBox"${C.adaBox(K.dsJenis) ? "" : " disabled"}>${opsi(C.BOX_DS, K.dsBox)}</select>`)}</div>` },
    { id: "unit", ik: "🤝", judul: "Unit, vendor, dan rate", isi: () => labG("Unit", seg("unit", ["vendor", "internal"], K.unit, (x) => (x === "vendor" ? "Vendor" : "Internal"))) + (K.unit === "internal" ? "" : `${lab("Vendor", `${inp("vendor", K.vendor, 'list="ct-ven" autocomplete="off"')}${dl("ct-ven", vendorL)}`)}${labG("Cara bayar pengiriman ini", `${seg("bayar", ["cash", "top"], K.bayar, (x) => (x === "cash" ? "Cash" : "TOP"))}<span class="ct-bawaan">${e(K.bawaan || "")}</span>`)}${K.bayar === "top" ? '<div class="ct-nb ct-nb--info">TOP: tarif dari Master Rate, ditagih vendor lewat invoice. Tidak ada pengajuan dana.</div>' : `${lab("Rate pengiriman", inp("rate", K.rate, 'inputmode="numeric" placeholder="0"'))}${labG("Skema bayar", `${seg("skema", Object.keys(C.SKEMA), K.skema, (x) => C.SKEMA[x])}${K.skema === "hybrid" ? `<div class="ct-brs"><span class="ct-bawaan">DP</span><select data-k="dpPil" style="width:auto">${[...C.DP_CEPAT.map((d) => `<option value="${d}"${C.DP_CEPAT.includes(+K.dp) && +K.dp === d ? " selected" : ""}>${d}/${100 - d}</option>`), `<option value="x"${C.DP_CEPAT.includes(+K.dp) ? "" : " selected"}>Lainnya</option>`].join("")}</select>${C.DP_CEPAT.includes(+K.dp) ? "" : `<input data-k="dp" value="${e(K.dp)}" inputmode="numeric" style="width:84px"><span class="ct-bawaan">%</span>`}</div>` : ""}<small id="ct-skinfo"></small>`)}<div class="ct-nb ${kepala ? "ct-nb--ok" : "ct-nb--info"}">${kepala ? "Dibuat Head: rate langsung disetujui." : "Rate dibandingkan otomatis dengan tarif Master Rate. Di atas tarif menunggu persetujuan Head Tracking."}</div>`}`) },
    { id: "driver", ik: "👤", judul: "Driver", opt: 1, isi: () => `<div class="ct-g2">${lab("Nama driver", inp("driver", K.driver, 'placeholder="Nama"'))}${lab("No. WA driver", inp("wa", K.wa, 'inputmode="tel" placeholder="08…"'))}</div>${lab("Plat", inp("plat", K.plat, 'placeholder="B 1234 XYZ" autocapitalize="characters"'))}${K.urus ? `<div class="ct-g2">${lab("Nama pengurus", inp("urusNama", K.urusNama, 'placeholder="Nama"'))}${lab("No. WA pengurus", inp("urusWa", K.urusWa, 'inputmode="tel" placeholder="08…"'))}</div>` : '<button type="button" class="mr-btn" data-ct="urus" style="justify-self:start">+ Pengurus driver</button>'}` },
    { id: "info", ik: "ℹ️", judul: "Info tambahan (PO, invoice, barang, berat)", opt: 1, hanya: "TR", isi: () => `<div class="ct-g2">${lab("PO #", inp("info.po", K.info.po))}${lab("Invoice #", inp("info.inv", K.info.inv))}</div>${lab("Deskripsi barang", inp("info.desk", K.info.desk))}<div class="ct-g3">${lab("Jumlah", inp("info.qty", K.info.qty, 'inputmode="numeric"'))}${lab("Kemasan", inp("info.kemasan", K.info.kemasan, 'placeholder="Packages"'))}${lab("G.W (kg)", inp("info.gw", K.info.gw, 'inputmode="numeric"'))}</div>` },
  ];
  const tampak = (b) => !b.hanya || (b.hanya === "TR") === (K.sub === "Trailer");
  const kotak = (b) => `<section class="ct-baris${b.opt ? " opt" : ""}" id="ct-r-${b.id}" data-id="${b.id}"${tampak(b) ? "" : " hidden"}><button type="button" class="ct-h" data-ct="baris" data-id="${b.id}" aria-expanded="false"><i class="ct-ik">${b.ik}</i><span class="ct-t"><small>${b.judul}</small><b class="ct-r"></b></span><span class="ct-chev">›</span></button><div class="ct-b" id="ct-b-${b.id}"><b class="ct-jd"><i aria-hidden="true">${b.ik}</i> ${b.judul}</b>${b.isi()}<button type="button" class="mr-btn mr-btn--utama ct-pakai" data-ct="pakai">Pakai</button></div></section>`;

  bukaLayer(`<header class="mr-panel__kepala"><div><h2>Catat order</h2><p class="mr-sub">Ketuk baris untuk mengisi. Baris oranye wajib diisi.</p></div><button class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup")}</button></header>
  <div class="mr-panel__isi"><form class="ct" id="ct" novalidate autocomplete="off"><div class="ct-top"><div class="ct-seg" id="ct-sub"></div><div class="ct-seg" id="ct-jtr"></div></div>${BARIS.map(kotak).join("")}</form></div>
  <footer class="mr-panel__kaki ct-bilah"><span class="ct-sum" id="ct-sum"></span><button type="button" class="mr-btn" data-aksi="tutup-layer">Batal</button><button type="button" class="mr-btn mr-btn--utama" id="ct-simpan">Simpan order</button></footer>`, { lebar: "lebar" });

  const root = $("#ct");
  const barisEl = (id) => $("#ct-r-" + id);
  const gambarUlang = (id) => { const b = BARIS.find((x) => x.id === id), el = $("#ct-b-" + id); el.innerHTML = `<b class="ct-jd"><i aria-hidden="true">${b.ik}</i> ${b.judul}</b>${b.isi()}<button type="button" class="mr-btn mr-btn--utama ct-pakai" data-ct="pakai">Pakai</button>`; skInfo(); };
  const atas = () => {
    $("#ct-sub").innerHTML = ["Distribusi", "Trailer"].map((x) => `<button type="button" class="mr-chip${K.sub === x ? " is-aktif" : ""}" data-ct="set" data-k="sub" data-v="${x}">${x === "Trailer" ? IK_KT + " " : "🚚 "}${x}</button>`).join("");
    $("#ct-jtr").innerHTML = K.sub === "Trailer" ? C.JENIS_TR.map((x) => `<button type="button" class="mr-chip${K.jenisTr === x ? " is-aktif" : ""}" data-ct="set" data-k="jenisTr" data-v="${x}">${x}</button>`).join("") : "";
    $("#ct-jtr").hidden = K.sub !== "Trailer";
  };
  const skInfo = () => { const el = $("#ct-skinfo"); if (el) el.textContent = C.infoSkema(K); };
  const kurang = () => C.kurang(K);
  /** Ringkasan tiap baris dan bilah bawah; dipanggil tiap ketikan (tanpa menggambar ulang isian). */
  const segar = () => {
    const r = C.ringkas(K), kur = kurang();
    BARIS.forEach((b) => { const el = barisEl(b.id), v = r[b.id], req = kur.includes(b.kurang || b.judul); el.hidden = !tampak(b); el.classList.toggle("req", req); $(".ct-r", el).textContent = req && !v ? "Belum diisi" : v || (b.opt ? "Opsional · isi nanti" : ""); });
    const s = $("#ct-sum"); s.textContent = kur.length ? "Lengkapi: " + kur.join(", ") : "Siap disimpan"; s.className = "ct-sum " + (kur.length ? "kurang" : "siap");
    const e2 = C.kontSalah(K); if (e2 && !kur.includes("Kontainer")) s.textContent += ` · ${e2} kontainer perlu dicek`;
  };
  const bukaBaris = (id) => { buka = buka === id ? "" : id; root.querySelectorAll(".ct-baris").forEach((x) => { const on = x.dataset.id === buka; x.classList.toggle("on", on); $(".ct-h", x).setAttribute("aria-expanded", on); }); if (buka) { const f = $("#ct-b-" + buka + " input:not([type=checkbox]):not([readonly]):not([hidden]), #ct-b-" + buka + " select"); if (f && matchMedia("(min-width: 761px)").matches) f.focus({ preventScroll: true }); barisEl(buka).scrollIntoView?.({ block: "nearest" }); } };
  
  /** Pilihan di segmen: ganti jenis/unit/cara bayar, lalu gambar ulang bagian yang terpengaruh. */
  const setPilih = (k, v) => {
    K[k] = v;
    if (k === "sub" || k === "jenisTr") { if (C.satuTitik(K)) { K.pick = K.pick.slice(0, 1); K.drop = K.drop.slice(0, 1); } atas(); ["rute", "armada", "tgl"].forEach(gambarUlang); }
    else if (k === "unit" || k === "bayar" || k === "skema" || k === "sasis" || k === "trArmada") gambarUlang(k === "sasis" || k === "trArmada" ? "armada" : "unit");
    segar();
  };
  root.addEventListener("click", (ev) => {
    const t = ev.target.closest("[data-ct]"); if (!t || !root.contains(t)) { if (ev.target.classList.contains("ct-baris") && buka && matchMedia("(max-width: 760px)").matches) bukaBaris(buka); return; } // ketuk latar gelap menutup lembar HP
    const a = t.dataset.ct, l = t.dataset.l, i = +t.dataset.i;
    if (a === "baris") return bukaBaris(t.dataset.id);
    if (a === "pakai") return bukaBaris(buka);
    if (a === "set") return setPilih(t.dataset.k, t.dataset.v);
    if (a === "no") { K.noManual = !K.noManual; K.noDo = ""; gambarUlang("tgl"); segar(); const f = $("#ct-b-tgl [data-k=noDo]"); if (K.noManual && f) f.focus(); return; }
    if (a === "urus") { K.urus = true; gambarUlang("driver"); return; }
    if (a === "tambah") { K[l].push(l === "barang" ? { nama: "", qty: "", satuan: "" } : l === "kont" ? { no: "", seal: "", size: "20", tipe: "DRY", dg: false } : ""); gambarUlang(l === "barang" ? "barang" : l === "kont" ? "kontainer" : "rute"); segar(); return; }
    if (a === "hapus") { if (K[l].length > 1) K[l].splice(i, 1); gambarUlang(l === "barang" ? "barang" : l === "kont" ? "kontainer" : "rute"); return segar(); }
    if (a === "tempel") { const w = $("#ct-tempel-w"); w.hidden = !w.hidden; if (!w.hidden) $("#ct-tempel").focus(); }
  });
  root.addEventListener("input", (ev) => {
    const t = ev.target, k = t.dataset.k; if (!k || k === "noDo" && !K.noManual) return;
    if (t.type === "checkbox") { pasang(K, k, t.checked); return segar(); }
    let v = t.value;
    if (k === "rate" || k === "dp") { const n = v.length - (t.selectionStart ?? v.length), nv = k === "rate" ? C.ribuan(v) : v.replace(/\D/g, "").slice(0, 2); if (nv !== v) { t.value = nv; const p = Math.max(0, nv.length - n); t.setSelectionRange?.(p, p); } v = nv; }
    if (/^kont\.\d+\.no$/.test(k)) { const nv = v.toUpperCase().replace(/[^A-Z0-9]/g, ""); if (nv !== v) t.value = nv; v = nv; }
    if (k === "plat") v = v.toUpperCase();
    pasang(K, k, k === "dp" ? +v || 0 : v); if (k === "plat" && t.value !== v) t.value = v;
    if (k === "rate" || k === "dp") skInfo();
    segar();
  });
  root.addEventListener("change", (ev) => {
    const t = ev.target, k = t.dataset.k;
    if (t.id === "ct-tempel") { const l = C.tempelKontainer(t.value); if (!l.length) return; K.kont = [...K.kont.filter((x) => x.no.trim()), ...l]; t.value = ""; gambarUlang("kontainer"); segar(); return toast(`${l.length} kontainer ditambahkan. Periksa yang bertanda merah.`); }
    if (!k) return;
    if (/^kont\.\d+\.no$/.test(k)) { gambarUlang("kontainer"); return segar(); }
    if (k === "dsJenis") { K.dsJenis = t.value; gambarUlang("armada"); return segar(); }
    if (k === "dpPil") { K.dp = t.value === "x" ? 60 : +t.value; gambarUlang("unit"); return segar(); }
    if (k === "vendor") { const b = bawaanVendor(K.vendor); if (b) { K.bayar = b.bayar === "top" ? "top" : "cash"; K.skema = (b.skema && b.skema.jenis) || K.skema; K.dp = (b.skema && b.skema.dp) || K.dp; } K.bawaan = K.vendor.trim() ? (b ? `Bawaan pengiriman terakhir vendor ini: ${K.bayar === "top" ? "TOP" : "Cash"}` : "Vendor baru: bawaan Cash") : ""; gambarUlang("unit"); return segar(); }
  });
  root.addEventListener("focusout", (ev) => { const t = ev.target; if (t.dataset && t.dataset.k === "plat") { t.value = t.value.trim().toUpperCase(); K.plat = t.value; } });
  // Esc menutup lembar baris yang terbuka dulu, bukan seluruh form
  const esc = (ev) => { if (!$("#ct")) return document.removeEventListener("keydown", esc, true); if (ev.key === "Escape" && buka) { ev.stopImmediatePropagation(); bukaBaris(buka); } };
  document.addEventListener("keydown", esc, true);

  $("#ct-simpan").onclick = async () => {
    const kur = kurang(); if (kur.length) { toast("Lengkapi: " + e(kur.join(", ")) + ".", "bahaya"); const b = BARIS.find((x) => kur.includes(x.kurang || x.judul)); if (b) { buka = ""; bukaBaris(b.id); } return; }
    const no = K.noDo.trim();
    if (K.noManual && jobs.some((j) => (rinci(j).noDo || "").toLowerCase() === no.toLowerCase())) { toast("No. DO sudah dipakai pengiriman lain.", "bahaya"); return bukaBaris("tgl"); }
    if (simpanLagi) return; simpanLagi = true; const tombol = $("#ct-simpan"); tombol.disabled = true; tombol.textContent = "Menyimpan…";
    try {
      const sekarang = Date.now(); let nomor = "", oto = "", riw = [];
      if (K.noManual) { nomor = no; riw = [C.riwayatNoDo("", no, S.u.nama || "", new Date(sekarang).toISOString())]; }
      else { const r = await cx.panggil("djNomor", { kelompokId: cx.kelompokId, jenis: C.nomorJenis(K) }); nomor = oto = String((r && r.nomor) || ""); if (!nomor) throw new Error("Nomor DO otomatis belum bisa diambil."); }
      const d = C.susunJob(K, { kelompokId: cx.kelompokId, uid: S.u.uid, nama: S.u.nama || "", hari, sekarang, noDo: nomor, noDoOto: oto, riwayat: riw, sla: kel.sla, targetTingkat: cx.targetTingkat });
      const ref = await addDoc(collection(db, "dj_job"), { ...d, diubah: serverTimestamp() });
      tutupLayer(); cx.sudah({ id: ref.id, ...d, diubah: null }); toast(`Order tersimpan: ${e(nomor || d.customer)}.`);
    } catch (err) { console.error(err); toast("Order belum tersimpan: " + e((err && err.message) || err), "bahaya"); tombol.disabled = false; tombol.textContent = "Simpan order"; simpanLagi = false; }
  };
  atas(); segar();
}
