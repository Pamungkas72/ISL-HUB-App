// Form Catat order Tracking (model C, 4 langkah; docs/kesepakatan/tracking-form-excel.md): 1 Jenis dan rute · 2 Muatan dan dokumen · 3 Vendor dan biaya · 4 Ringkasan. Data dibentuk daily-job-catat-hitung.js.
import { e, $, toast, bukaLayer, tutupLayer } from "./ui.js";
import { ikon } from "./ikon.js";
import { db } from "./firebase-config.js";
import { collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import * as C from "./daily-job-catat-hitung.js";
import { pasangBiaya, simpanKategoriBaru } from "./daily-job-biaya-ui.js";
import { rinci } from "./daily-job-tracking-hitung.js";

export const bolehCatat = (S, kid) => C.bolehCatat({ kelola: S.kelola, uid: S.u.uid, kelompok: S.kelompok.find((k) => k.id === kid), anggota: S.kelompokSaya === kid });

const IK_KT = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" style="vertical-align:-3px"><rect x="3" y="6" width="18" height="12" rx="1"/><path d="M7 6v12M11 6v12M15 6v12M19 6v12"/></svg>';
const SUB = ["Pilih jenis order, lalu isi tanggal dan rute.", "Isi muatan, armada, dan dokumen.", "Isi vendor, harga beli, driver, dan biaya.", "Periksa ringkasan, lalu simpan."];
const unik = (l) => [...new Set(l.filter(Boolean))].sort((a, b) => a.localeCompare(b, "id"));
const opsi = (l, v) => l.map((x) => `<option${String(x) === String(v) ? " selected" : ""}>${e(x)}</option>`).join("");
const dl = (id, l) => `<datalist id="${id}">${l.map((x) => `<option value="${e(x)}">`).join("")}</datalist>`;
const seg = (k, l, v, lab = (x) => x) => `<div class="ct-seg">${l.map((x) => `<button type="button" class="mr-chip${x === v ? " is-aktif" : ""}" data-ct="set" data-k="${k}" data-v="${e(x)}">${e(lab(x))}</button>`).join("")}</div>`;
const lab = (t, isi, kls = "") => `<label class="ct-lab ${kls}"><span>${t}</span>${isi}</label>`;
const labG = (t, isi) => `<div class="ct-lab" role="group" aria-label="${t}"><span>${t}</span>${isi}</div>`; // kelompok tombol: bukan <label>, supaya ketukan teks tidak menekan tombol pertama
const inp = (k, v, ekstra = "") => `<input data-k="${k}" value="${e(v)}" ${ekstra}>`;
const pasang = (o, jalur, v) => { const p = jalur.split("."), a = p.pop(); p.reduce((x, k) => x[k], o)[a] = v; };

/** Buka form Catat order. cx = { S, kelompokId, jobs, panggil(nama, data), tulisJob(doc) -> id, sudah(job) } dari daily-job.js. */
export function bukaCatat(cx) {
  const S = cx.S, kel = S.kelompok.find((k) => k.id === cx.kelompokId) || {}, kepala = (kel.kepala || []).includes(S.u.uid) || S.kelola, hari = cx.hari;
  const K = C.keadaanAwal(hari), jobs = cx.jobs || [], R = jobs.map(rinci);
  const lokasiL = unik(R.flatMap((r) => (r.titik || []).map((t) => t.nama))), vendorL = unik(R.map((r) => r.vendor).filter((v) => v && !/^internal$/i.test(v))), custL = unik(jobs.map((j) => j.customer));
  const consL = unik(R.map((r) => r.consignee)), depoL = unik(R.map((r) => r.depo)), yymm = C.yymmDari(hari);
  let lg = 1, simpanLagi = false; const salah = new Set(); // salah = kunci data-k yang ditandai wajib tapi kosong
  const bawaanVendor = (v) => { const j = jobs.filter((x) => (rinci(x).vendor || "").toLowerCase() === v.trim().toLowerCase() && rinci(x).bayar).sort((a, b) => String(b.dibuatPada || "").localeCompare(String(a.dibuatPada || "")))[0]; return j ? rinci(j) : null; };

  // lg = langkah; hanya = DS (Distribusi) / TR (Trailer); lipat = kartu lipat; kurang = judul di daftar wajib bila beda dari judul.
  const BARIS = [
    { id: "customer", lg: 1, ik: "🏢", judul: "Customer", hanya: "DS", isi: () => lab("Customer", inp("customer", K.customer, 'list="ct-cust" autocomplete="off"')) },
    { id: "tgl", lg: 1, ik: "📅", judul: "Tanggal muat · No. DO", kurang: "No. DO", isi: () => lab("Tanggal muat", inp("tgl", K.tgl, 'type="date"')) + lab("No. DO / surat jalan", `<div class="ct-brs"><input data-k="noDo" value="${e(K.noManual ? K.noDo : C.prefixNo(K, yymm) + "…")}" ${K.noManual ? "" : "readonly"} style="flex:1"><button type="button" class="mr-btn" data-ct="no">${K.noManual ? "Otomatis" : "Ubah"}</button></div><small>${K.noManual ? "Manual: ikuti nomor di surat jalan/dokumen yang ada." : "Otomatis: nomor urut diberikan saat disimpan, dicetak di surat jalan."}</small>`) },
    { id: "rute", lg: 1, ik: "📍", judul: "Rute", isi: () => `<div class="ct-lok">${(C.repo(K) ? [["pick", "Pick up (CY / depo / gudang)", "CY, depo, atau gudang"], ["drop", "Tujuan (depo / gudang)", "Depo atau gudang tujuan"]] : [["pick", "Pick up", "Lokasi muat"], ["drop", "Drop", "Lokasi bongkar"]]).map(([l, n, ph]) => `<div><b class="ct-bawaan">${n}</b>${K[l].map((v, i) => `<div class="ct-brs"><input data-k="${l}.${i}" value="${e(v)}" placeholder="${ph}" list="ct-lokl" autocomplete="off"><button type="button" class="mr-btn" data-ct="hapus" data-l="${l}" data-i="${i}" aria-label="Hapus"${K[l].length < 2 ? " disabled" : ""}>✕</button></div>`).join("")}${C.satuTitik(K) ? "" : `<button type="button" class="mr-btn" data-ct="tambah" data-l="${l}" style="justify-self:start">+ ${n}</button>`}</div>`).join("")}</div>` },
    { id: "barang", lg: 2, ik: "📦", judul: "Barang (dicetak di surat jalan)", opt: 1, hanya: "DS", isi: () => `${K.barang.map((b, i) => `<div class="ct-brg"><input data-k="barang.${i}.nama" value="${e(b.nama)}" placeholder="Nama barang"><input data-k="barang.${i}.qty" value="${e(b.qty)}" placeholder="Qty" inputmode="numeric"><input data-k="barang.${i}.satuan" value="${e(b.satuan)}" placeholder="Satuan"><button type="button" class="mr-btn" data-ct="hapus" data-l="barang" data-i="${i}" aria-label="Hapus"${K.barang.length < 2 ? " disabled" : ""}>✕</button></div>`).join("")}<button type="button" class="mr-btn" data-ct="tambah" data-l="barang" style="justify-self:start">+ Tambah barang</button>` },
    { id: "kontainer", lg: 2, ik: "🔲", judul: "Kontainer", hanya: "TR", isi: () => `${C.repo(K) ? '<div class="ct-nb ct-nb--info">Repo: kontainer kosong (F/E bawaan MTY), tanpa barang dan tanpa B/L wajib.</div>' : ""}<small>${C.kontIsi(K).length ? "Party " + C.kontIsi(K).length : "Per B/L"}</small>${K.kont.map((x, i) => `<div class="ct-kt${x.no && !C.barisKont(x).valid ? " salah" : ""}"><input class="ct-kt-no" data-k="kont.${i}.no" value="${e(x.no)}" placeholder="ABCU1234567" autocapitalize="characters" autocomplete="off"><input class="ct-kt-seal" data-k="kont.${i}.seal" value="${e(x.seal)}" placeholder="No. seal"><select data-k="kont.${i}.size" aria-label="Size">${opsi(C.SIZE_KT, x.size)}</select><select data-k="kont.${i}.tipe" aria-label="Type">${opsi(C.TIPE_KT, x.tipe)}</select><label class="ct-dg" title="Barang berbahaya"><input type="checkbox" data-k="kont.${i}.dg"${x.dg ? " checked" : ""}> DG</label><button type="button" class="mr-btn" data-ct="hapus" data-l="kont" data-i="${i}" aria-label="Hapus"${K.kont.length < 2 ? " disabled" : ""}>✕</button><small class="ct-e">${x.no && !C.barisKont(x).valid ? "No. kontainer tidak valid (cek digit). Periksa lagi." : ""}</small></div>`).join("")}<div class="ct-brs"><button type="button" class="mr-btn" data-ct="tambah" data-l="kont">+ Kontainer</button><button type="button" class="mr-btn" data-ct="tempel">📋 Tempel dari Excel</button></div><div id="ct-tempel-w" hidden><small>Salin kolom No. container, Size, Type, BB dari Excel lalu tempel di sini</small><textarea id="ct-tempel" rows="4"></textarea></div>` },
    { id: "armada", lg: 2, ik: "🚚", judul: "Armada", isi: () => K.sub === "Trailer"
      ? labG("Armada", seg("trArmada", ["Trailer engkel", "Trailer tronton"], K.trArmada, (x) => x.replace("Trailer ", "").replace(/^./, (c) => c.toUpperCase()))) + labG("Jenis sasis", `${seg("sasis", C.SASIS, K.sasis)}${K.sasis === "Lainnya" ? inp("sasisX", K.sasisX, 'placeholder="Ketik jenis sasis"') : ""}`)
      : `<div class="ct-g2">${lab("Jenis kendaraan", `<select data-k="dsJenis">${opsi(C.JENIS_DS, K.dsJenis)}</select>`)}${lab("Tipe box", `<select data-k="dsBox"${C.adaBox(K.dsJenis) ? "" : " disabled"}>${opsi(C.BOX_DS, K.dsBox)}</select>`)}</div>` },
    { id: "dokumen", lg: 2, ik: "📄", judul: "Customer dan dokumen", hanya: "TR", isi: () => { const rp = C.repo(K); return `${lab("Customer (pemesan)", inp("customer", K.customer, 'list="ct-cust" placeholder="Kode, mis. UNIAIR" autocomplete="off"'))}${lab("Pemilik barang (Shipment)" + (rp ? " · opsional" : ""), inp("consignee", K.consignee, 'list="ct-cons" placeholder="PT pemilik barang / consignee" autocomplete="off"'))}${labG("Entitas penagih", seg("entitas", C.ENTITAS, K.entitas, (x) => (x === "LIANI" ? "LIANI (LPCL)" : x)))}${rp ? "" : `<div class="ct-g2">${lab("No. B/L" + (K.jenisTr === "Impor" ? "" : " · opsional"), inp("bl", K.bl))}${K.jenisTr === "Domestik" ? "" : lab("AJU", inp("aju", K.aju, 'placeholder="No. AJU" autocomplete="off"'))}</div>`}${labG("F/E", seg("fe", C.FE, K.fe))}<div class="ct-g2">${rp ? "" : lab("TPS asal", `<select data-k="tps">${opsi(C.TPS, K.tps)}</select>`)}${lab("Empty depo", inp("depo", K.depo, 'list="ct-depo" placeholder="Depo MT" autocomplete="off"'))}</div>`; } },
    { id: "unit", lg: 3, ik: "🤝", judul: "Vendor dan harga beli", kurang: "Unit, vendor, dan rate", isi: () => labG("Unit", seg("unit", ["vendor", "internal"], K.unit, (x) => (x === "vendor" ? "Vendor" : "Internal"))) + (K.unit === "internal" ? "" : `${lab("Vendor", inp("vendor", K.vendor, 'list="ct-ven" autocomplete="off"'))}${labG("Cara bayar pengiriman ini", `${seg("bayar", ["cash", "top"], K.bayar, (x) => (x === "cash" ? "Cash" : "TOP"))}<span class="ct-bawaan">${e(K.bawaan || "")}</span>`)}${K.bayar === "top" ? '<div class="ct-nb ct-nb--info">TOP: tarif dari Master Rate, ditagih vendor lewat invoice. Tidak ada pengajuan dana.</div>' : `${lab("Harga beli (rate vendor)", inp("rate", K.rate, 'inputmode="numeric" placeholder="0"'))}${labG("Skema bayar", `${seg("skema", Object.keys(C.SKEMA), K.skema, (x) => C.SKEMA[x])}${K.skema === "hybrid" ? `<div class="ct-brs"><span class="ct-bawaan">DP</span><select data-k="dpPil" style="width:auto">${[...C.DP_CEPAT.map((d) => `<option value="${d}"${C.DP_CEPAT.includes(+K.dp) && +K.dp === d ? " selected" : ""}>${d}/${100 - d}</option>`), `<option value="x"${C.DP_CEPAT.includes(+K.dp) ? "" : " selected"}>Lainnya</option>`].join("")}</select>${C.DP_CEPAT.includes(+K.dp) ? "" : `<input data-k="dp" value="${e(K.dp)}" inputmode="numeric" style="width:84px"><span class="ct-bawaan">%</span>`}</div>` : ""}<small id="ct-skinfo"></small>`)}<div class="ct-nb ${kepala ? "ct-nb--ok" : "ct-nb--info"}">${kepala ? "Dibuat Head: rate langsung disetujui." : "Rate dibandingkan otomatis dengan tarif Master Rate. Di atas tarif menunggu persetujuan Head Tracking."}</div>`}`) },
    { id: "driver", lg: 3, ik: "👤", judul: "Driver", opt: 1, isi: () => `<div class="ct-g2">${lab("Nama driver", inp("driver", K.driver, 'placeholder="Nama"'))}${lab("No. WA driver", inp("wa", K.wa, 'inputmode="tel" placeholder="08…"'))}</div>${lab("Plat", inp("plat", K.plat, 'placeholder="B 1234 XYZ" autocapitalize="characters"'))}${K.urus ? `<div class="ct-g2">${lab("Nama pengurus", inp("urusNama", K.urusNama, 'placeholder="Nama"'))}${lab("No. WA pengurus", inp("urusWa", K.urusWa, 'inputmode="tel" placeholder="08…"'))}</div>` : '<button type="button" class="mr-btn" data-ct="urus" style="justify-self:start">+ Pengurus driver</button>'}` },
    { id: "biaya", lg: 3, ik: "💸", judul: "Biaya tambahan", opt: 1, lipat: 1, isi: () => '<div id="ct-bi-w" class="ct-bw"></div>' },
    { id: "info", lg: 3, ik: "ℹ️", judul: "Info tambahan (DO pelayaran, PO, invoice, barang)", opt: 1, lipat: 1, hanya: "TR", isi: () => `<div class="ct-g2">${lab("No. DO pelayaran", inp("doPel", K.doPel))}${lab("Exp D.O", inp("expDo", K.expDo, 'type="date"'))}</div><div class="ct-g2">${lab("PO #", inp("info.po", K.info.po))}${lab("Invoice #", inp("info.inv", K.info.inv))}</div>${C.repo(K) ? "" : `${lab("Deskripsi barang", inp("info.desk", K.info.desk))}<div class="ct-g3">${lab("Jumlah", inp("info.qty", K.info.qty, 'inputmode="numeric"'))}${lab("Kemasan", inp("info.kemasan", K.info.kemasan, 'placeholder="Packages"'))}${lab("G.W (kg)", inp("info.gw", K.info.gw, 'inputmode="numeric"'))}</div>`}` },
  ];
  const tampak = (b) => !b.hanya || (b.hanya === "TR") === (K.sub === "Trailer");
  const kotak = (b) => `<section class="ct-baris${b.opt ? " opt" : ""}${b.lipat ? " lipat" : ""}" id="ct-r-${b.id}" data-id="${b.id}" hidden>${b.lipat
    ? `<button type="button" class="ct-h" data-ct="baris" data-id="${b.id}" aria-expanded="false"><i class="ct-ik">${b.ik}</i><span class="ct-t"><small>${b.judul}</small><b class="ct-r"></b></span><span class="ct-chev">›</span></button>`
    : `<div class="ct-h"><i class="ct-ik">${b.ik}</i><span class="ct-t"><small>${b.judul}</small></span></div>`}<div class="ct-b" id="ct-b-${b.id}">${b.isi()}</div></section>`;

  bukaLayer(`<header class="mr-panel__kepala"><div><h2>Catat order</h2><p class="mr-sub" id="ct-subjudul"></p></div><button class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup")}</button></header>
  <div class="mr-panel__isi"><form class="ct" id="ct" novalidate autocomplete="off"><nav class="ct-lg" id="ct-lg" aria-label="Langkah"></nav><div class="ct-top"><div class="ct-seg" id="ct-sub"></div><div class="ct-seg" id="ct-jtr"></div></div>${BARIS.map(kotak).join("")}<div class="ct-ring" id="ct-ring" hidden></div>${dl("ct-cust", custL)}${dl("ct-cons", consL)}${dl("ct-depo", depoL)}${dl("ct-ven", vendorL)}${dl("ct-lokl", lokasiL)}</form></div>
  <footer class="mr-panel__kaki ct-bilah"><button type="button" class="mr-btn" id="ct-kbl">Batal</button><button type="button" class="mr-btn mr-btn--utama" id="ct-lnj">Lanjut</button><button type="button" class="mr-btn mr-btn--utama" id="ct-simpan" hidden>Simpan order</button></footer>`, { lebar: "lebar" });

  const root = $("#ct");
  const barisEl = (id) => $("#ct-r-" + id);
  const gambarUlang = (id) => { $("#ct-b-" + id).innerHTML = BARIS.find((x) => x.id === id).isi(); skInfo(); tandai(); };
  const atas = () => {
    $("#ct-sub").innerHTML = ["Distribusi", "Trailer"].map((x) => `<button type="button" class="mr-chip${K.sub === x ? " is-aktif" : ""}" data-ct="set" data-k="sub" data-v="${x}">${x === "Trailer" ? IK_KT + " " : "🚚 "}<span>${x}</span></button>`).join("");
    $("#ct-jtr").innerHTML = K.sub === "Trailer" ? C.JENIS_TR.map((x) => `<button type="button" class="mr-chip${K.jenisTr === x ? " is-aktif" : ""}" data-ct="set" data-k="jenisTr" data-v="${x}">${x}</button>`).join("") : "";
    $("#ct-jtr").hidden = K.sub !== "Trailer";
  };
  const skInfo = () => { const el = $("#ct-skinfo"); if (el) el.textContent = C.infoSkema(K); };
  /** Tandai isian wajib yang kosong (merah) sesuai `salah`; yang sudah terisi dilepas. */
  const tandai = () => root.querySelectorAll("[data-k]").forEach((el) => { const on = salah.has(el.dataset.k); el.classList.toggle("ct-salah", on); if (on) el.setAttribute("aria-invalid", "true"); else el.removeAttribute("aria-invalid"); });
  /** Ringkasan kartu lipat dan tampil/sembunyi baris sesuai langkah dan jenis. */
  const segar = () => {
    const r = C.ringkas(K);
    BARIS.forEach((b) => { const el = barisEl(b.id); el.hidden = !(tampak(b) && b.lg === lg); if (b.lipat) $(".ct-r", el).textContent = r[b.id] || "Opsional · isi nanti"; });
  };
  const ringkasan = () => {
    const r = C.ringkas(K), rows = [["Jenis", 1, K.sub === "Trailer" ? "Trailer · " + K.jenisTr : "Distribusi"], ...BARIS.filter(tampak).map((b) => [b.judul, b.lg, r[b.id] || "–"])], salahKont = C.kontSalah(K);
    $("#ct-ring").innerHTML = `${rows.map(([j, n, v]) => `<button type="button" class="ct-rg" data-ct="ke" data-lg="${n}"><span>${j}</span><b>${e(v)}</b><i>Ubah</i></button>`).join("")}${salahKont ? `<div class="ct-nb ct-nb--info">${salahKont} kontainer perlu dicek</div>` : ""}`;
  };
  const tampil = () => {
    $("#ct-lg").innerHTML = C.LANGKAH.map((n, i) => `<button type="button" class="ct-lg__i${i + 1 === lg ? " on" : i + 1 < lg ? " ok" : ""}" data-ct="ke" data-lg="${i + 1}"${i + 1 === lg ? ' aria-current="step"' : ""}><i>${i + 1 < lg ? "✓" : i + 1}</i><span>${n}</span></button>`).join("");
    $("#ct-subjudul").textContent = SUB[lg - 1];
    $(".ct-top").hidden = lg !== 1;
    if (lg === 4) ringkasan();
    $("#ct-ring").hidden = lg !== 4;
    $("#ct-kbl").textContent = lg === 1 ? "Batal" : "Kembali"; $("#ct-lnj").hidden = lg === 4; $("#ct-simpan").hidden = lg !== 4;
    segar(); tandai();
    const isi = $(".mr-panel__isi"); if (isi) isi.scrollTop = 0;
  };
  const tandaiKosong = (m) => {
    m.forEach((x) => salah.add(x.f)); tandai();
    toast("Lengkapi: " + e([...new Set(m.map((x) => x.baris))].join(", ")) + ".", "bahaya");
    const f = [...root.querySelectorAll(`[data-k="${m[0].f}"]`)].find((el) => el.offsetParent); if (f) { f.focus({ preventScroll: true }); f.scrollIntoView?.({ block: "center" }); }
  };
  /** Pindah ke langkah n; maju hanya bila langkah-langkah sebelumnya lengkap, bila tidak berhenti di langkah yang kurang dan menandainya. */
  const ke = (n) => {
    if (n > lg) { const s = C.langkahKurang(K, n - 1); if (s) { lg = s; tampil(); return tandaiKosong(C.kosong(K).filter((x) => x.langkah === s)); } }
    lg = n; tampil();
  };

  /** Pilihan di segmen: ganti jenis/unit/cara bayar, lalu gambar ulang bagian yang terpengaruh. */
  const setPilih = (k, v) => {
    K[k] = v;
    if (k === "sub" || k === "jenisTr") { if (C.satuTitik(K)) { K.pick = K.pick.slice(0, 1); K.drop = K.drop.slice(0, 1); } K.fe = C.repo(K) ? "MTY" : "FCL"; salah.clear(); atas(); ["customer", "rute", "kontainer", "armada", "dokumen", "info", "tgl"].forEach(gambarUlang); pasangBi(); }
    else if (k === "entitas" || k === "fe") gambarUlang("dokumen");
    else if (k === "unit" || k === "bayar" || k === "skema") gambarUlang("unit");
    else if (k === "sasis" || k === "trArmada") gambarUlang("armada");
    segar();
  };
  const baru = { barang: () => ({ nama: "", qty: "", satuan: "" }), kont: () => ({ no: "", seal: "", size: "20", tipe: "DRY", dg: false }) }, areaDari = { barang: "barang", kont: "kontainer" };
  root.addEventListener("click", (ev) => {
    const t = ev.target.closest("[data-ct]"); if (!t || !root.contains(t)) return;
    const a = t.dataset.ct, l = t.dataset.l, i = +t.dataset.i;
    if (a === "baris") { const el = barisEl(t.dataset.id), on = !el.classList.contains("on"); el.classList.toggle("on", on); t.setAttribute("aria-expanded", on); return; }
    if (a === "set") return setPilih(t.dataset.k, t.dataset.v);
    if (a === "ke") return ke(+t.dataset.lg);
    if (a === "no") { K.noManual = !K.noManual; K.noDo = ""; gambarUlang("tgl"); segar(); const f = $("#ct-b-tgl [data-k=noDo]"); if (K.noManual && f) f.focus(); return; }
    if (a === "urus") { K.urus = true; gambarUlang("driver"); return; }
    if (a === "tambah") { K[l].push(baru[l] ? baru[l]() : ""); gambarUlang(areaDari[l] || "rute"); return segar(); }
    if (a === "hapus") { if (K[l].length > 1) K[l].splice(i, 1); gambarUlang(areaDari[l] || "rute"); return segar(); }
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
    if (v.trim() && salah.delete(k)) tandai(); // isian wajib yang sudah terisi tidak lagi merah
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
  const pasangBi = () => { $("#ct-b-biaya").innerHTML = BARIS.find((x) => x.id === "biaya").isi(); pasangBiaya($("#ct-bi-w"), K.biaya, C.kategoriBiaya(kel, C.jenisBiaya(K)), segar); }; // daftar kategori mengikuti lini (Trailer / Distribusi)
  pasangBi();

  $("#ct-kbl").onclick = () => (lg === 1 ? tutupLayer() : ke(lg - 1));
  $("#ct-lnj").onclick = () => { const m = C.kosong(K).filter((x) => x.langkah === lg); if (m.length) return tandaiKosong(m); ke(lg + 1); };
  $("#ct-simpan").onclick = async () => {
    const m = C.kosong(K); if (m.length) { const s = m[0].langkah; lg = s; tampil(); return tandaiKosong(m.filter((x) => x.langkah === s)); }
    const no = K.noDo.trim();
    if (K.noManual && jobs.some((j) => (rinci(j).noDo || "").toLowerCase() === no.toLowerCase())) { toast("No. DO sudah dipakai pengiriman lain.", "bahaya"); lg = 1; tampil(); return; }
    if (simpanLagi) return; simpanLagi = true; const tombol = $("#ct-simpan"); tombol.disabled = true; tombol.textContent = "Menyimpan…";
    try {
      const sekarang = Date.now(); let nomor = "", oto = "", riw = [];
      if (K.noManual) { nomor = no; riw = [C.riwayatNoDo("", no, S.u.nama || "", new Date(sekarang).toISOString())]; }
      else { const r = await cx.panggil("djNomor", { kelompokId: cx.kelompokId, jenis: C.nomorJenis(K) }); nomor = oto = String((r && r.nomor) || ""); if (!nomor) throw new Error("Nomor DO otomatis belum bisa diambil."); }
      const d = C.susunJob(K, { kelompokId: cx.kelompokId, uid: S.u.uid, nama: S.u.nama || "", hari, sekarang, noDo: nomor, noDoOto: oto, riwayat: riw, sla: kel.sla, targetTingkat: cx.targetTingkat });
      const ref = await addDoc(collection(db, "dj_job"), { ...d, diubah: serverTimestamp() });
      await simpanKategoriBaru(kel, C.jenisBiaya(K), K.biaya);
      tutupLayer(); cx.sudah({ id: ref.id, ...d, diubah: null }); toast(`Order tersimpan: ${e(nomor || d.customer)}.`);
    } catch (err) { console.error(err); toast("Order belum tersimpan: " + e((err && err.message) || err), "bahaya"); tombol.disabled = false; tombol.textContent = "Simpan order"; simpanLagi = false; }
  };
  atas(); tampil();
}
