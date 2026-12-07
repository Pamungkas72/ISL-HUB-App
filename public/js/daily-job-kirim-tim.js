// Performa Tracking, segmen "Tim tracking": skor 0-100 per orang dari jejak sistem di data job (tautan, langkah, foto, lokasi, POD). window.DJKTim = { hitung, html }.
// Indikator yang jejaknya belum tercatat bernilai null ("–", tidak masuk rata-rata). Diuji tests/unit/daily-job-kirim-tim.test.js.
(function (akar) {
  const HARI = 864e5, WIB = 7 * 36e5, PERAN = ["Admin", "Head", "Ops", "Driver"];
  const IND = {
    Admin: ["Order lengkap saat dicatat", "Tautan driver dikirim sebelum berangkat", "POD diverifikasi ≤1 hari kerja"],
    Head: ["Pengajuan dana diputus ≤4 jam", "Masalah ditindaklanjuti ≤24 jam", "Antrean setuju bersih tiap hari"],
    Ops: ["Langkah dicatat tepat waktu", "Kendala ditangani ≤2 jam", "Kepatuhan driver binaan"],
    Driver: ["Tautan dibuka sebelum muat", "Foto muat/bongkar lengkap", "Lokasi live dibagikan", "POD diunggah tepat waktu"],
  };
  const e = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const rinci = (j) => (j && j.rinci) || {}, norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
  // Waktu job: ms epoch, atau teks WIB "YYYY-MM-DD[THH:mm]" seperti langkah driver.
  const ms = (t) => (typeof t === "number" ? t : t ? Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(String(t)) ? t : String(t).length === 10 ? t + "T00:00+07:00" : t + "+07:00") : NaN);
  const tglWib = (m) => new Date(m + WIB).toISOString().slice(0, 10);
  const titikPD = (j) => (rinci(j).titik || []).filter((x) => x && (x.t === "P" || x.t === "D"));
  const selesaiT = (t) => (t.langkah || {}).selesai || t.selesai;
  const hariKerja = (a, b) => { let n = 0; for (let m = a; tglWib(m) < tglWib(b); m += HARI) { const h = new Date(m + WIB + HARI).getUTCDay(); if (h !== 0 && h !== 6) n++; } return n; };
  const oran = (ok, n) => (n ? Math.round((100 * ok) / n) : null);
  const rata = (a) => { const v = a.filter((x) => x != null); return v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length) : null; };

  const pertamaTiba = (j) => { const a = titikPD(j).filter((t) => t.t === "P").map((t) => ms((t.langkah || {}).tiba || (t.langkah || {}).mulai)).filter((x) => x === x); return a.length ? Math.min(...a) : NaN; };
  const terkirimMs = (j) => { const r = rinci(j), w = r.terkirim && ms(r.terkirim.w); if (w === w && w) return w; const d = titikPD(j).filter((t) => t.t === "D"); const s = d.map((t) => ms(selesaiT(t))); return d.length && s.every((x) => x === x) ? Math.max(...s) : NaN; };

  /** Admin: [order lengkap, tautan sebelum berangkat, POD diverifikasi]; setiap butir { ok, n } agar bisa digabung. */
  function indAdmin(jobs, now) {
    let a = [0, 0], b = [0, 0], c = [0, 0];
    jobs.forEach((j) => {
      const r = rinci(j), t = titikPD(j), lengkap = j.customer && r.noDo && r.tglKirim && r.driver && r.plat && t.some((x) => x.t === "P" && x.nama) && t.some((x) => x.t === "D" && x.nama);
      a[1]++; if (lengkap) a[0]++;
      const p = pertamaTiba(j), dibuat = r.tautanDriver && r.tautanDriver.dibuat;
      if (p === p || String(r.tglKirim || "") < tglWib(now)) { b[1]++; if (dibuat && (p !== p || dibuat <= p)) b[0]++; }
      const tk = terkirimMs(j), pf = r.podFisik && ms(r.podFisik.w), tp = pf || (r.tglPod ? ms(r.tglPod) : NaN);
      if (tk === tk) { if (tp === tp) { c[1]++; if (hariKerja(tk, tp) <= 1) c[0]++; } else if (hariKerja(tk, now) > 1) c[1]++; }
    });
    return [oran(...a), oran(...b), oran(...c)];
  }
  /** Driver: [tautan dibuka sebelum muat, foto lengkap, lokasi live, POD tepat waktu]. */
  function indDriver(jobs, now) {
    let a = [0, 0], f = [0, 0], l = [0, 0], p = [0, 0];
    jobs.forEach((j) => {
      const r = rinci(j), td = r.tautanDriver || {}; if (!td.dibuat) return; // tanpa tautan driver tidak ada jejak
      const mp = pertamaTiba(j), tk = terkirimMs(j), mulai = mp === mp || titikPD(j).some((t) => (t.langkah || {}).tiba || selesaiT(t));
      if (td.dibuka) { a[1]++; if (mp !== mp || td.dibuka <= mp) a[0]++; } else if (mp === mp || String(r.tglKirim || "") < tglWib(now)) a[1]++;
      titikPD(j).forEach((t, i) => { if (!selesaiT(t)) return; f[1]++; if ((r.fotoDriver || []).some((x) => x && x.titik === i) || ((t.dok || {}).foto || []).length) f[0]++; });
      if (mulai || tk === tk) { l[1]++; if (r.liveMaps && r.liveMaps.url) l[0]++; }
      if (tk === tk) { const pd = r.podDriver && r.podDriver.w; if (pd) { p[1]++; if (pd - tk <= 3 * HARI) p[0]++; } else if (now - tk > 3 * HARI) p[1]++; } // batas 3 hari = "POD terlambat" di masalahJob
    });
    return [oran(...a), oran(...f), oran(...l), oran(...p)];
  }
  /** Head: hanya bila ctx.dana tersedia (dj_dana: dibuat, diubah/putus.w dalam ms); sisanya belum tercatat. */
  function indHead(dana) {
    const d = (dana || []).filter((x) => (x.status === "disetujui" || x.status === "ditolak") && x.dibuat);
    const w = (x) => (x.putus && x.putus.w) || x.diubah, ok = d.filter((x) => w(x) - x.dibuat <= 4 * 36e5).length;
    return [oran(ok, d.length), null, null];
  }

  /** Hitung kartu tim per peran dan siapa yang boleh melihat apa. ctx: { jobs, peran, uid, pengguna, rentang, dana, now }. */
  function hitung(ctx) {
    const c = ctx || {}, now = c.now || Date.now(), [d0, d1] = (c.rentang || []).map((d) => (d instanceof Date ? d : new Date(d)));
    const dari = d0 ? tglWib(+d0 - 0) : "", sampai = d1 ? tglWib(+d1) : "9999";
    const jobs = (c.jobs || []).filter((j) => { if (!j || j.status === "batal") return false; const t = String(rinci(j).tglKirim || j.tglMasuk || "").slice(0, 10); return t && t >= dari && t <= sampai; });
    const peng = c.pengguna || [], namaUid = {}, perUid = {}; peng.forEach((u) => { namaUid[u.uid] = u.nama; perUid[u.uid] = norm(u.peran); });
    const opsList = peng.filter((u) => perUid[u.uid] === "ops"), opsNama = new Map(opsList.map((u) => [norm(u.nama), u]));
    // Driver per nama; pembina = akun Ops yang paling sering mencatat langkah/POD di job driver itu.
    const drv = new Map();
    jobs.forEach((j) => { const r = rinci(j), n = norm(r.driver); if (!n) return; if (!drv.has(n)) drv.set(n, { nama: String(r.driver).trim(), plat: new Set(), jobs: [], ops: {} }); const x = drv.get(n); x.jobs.push(j); if (r.plat) x.plat.add(String(r.plat).toUpperCase());
      [...titikPD(j).flatMap((t) => Object.values(t.oleh || {})), (r.podFisik || {}).oleh].forEach((o) => { const u = opsNama.get(norm(o)); if (u) x.ops[u.uid] = (x.ops[u.uid] || 0) + 1; }); });
    const kartu = (id, nama, sub, ind, ekstra) => ({ id, nama, sub, ind, skor: rata(ind), ...ekstra });
    const Driver = [...drv.entries()].map(([k, x]) => { const top = Object.entries(x.ops).sort((a, b) => b[1] - a[1])[0], p = top ? top[0] : ""; return kartu("d:" + k, x.nama, [...x.plat].join(", "), indDriver(x.jobs, now), { pembinaUid: p, pembina: p ? namaUid[p] : "" }); });
    const Ops = opsList.map((u) => { const b = Driver.filter((x) => x.pembinaUid === u.uid); return kartu("o:" + u.uid, u.nama, "", [null, null, rata(b.map((x) => x.skor))], { uid: u.uid, binaan: b.length }); });
    const per = new Map(); jobs.forEach((j) => { const u = j.dibuatOleh; if (u && perUid[u] !== "ops" && perUid[u] !== "head") { if (!per.has(u)) per.set(u, { nama: namaUid[u] || j.dibuatNama || u, jobs: [] }); per.get(u).jobs.push(j); } });
    const Admin = [...per.entries()].map(([u, x]) => kartu("a:" + u, x.nama, "", indAdmin(x.jobs, now), { uid: u }));
    const headL = peng.filter((u) => perUid[u.uid] === "head"), hi = indHead(c.dana);
    const Head = headL.map((u) => kartu("h:" + u.uid, u.nama, "", hi, { uid: u.uid }));
    const semua = { Admin, Head, Ops, Driver }, p = norm(c.peran), saya = c.uid;
    // Hak lihat: head semua; admin skor sendiri; ops skor sendiri + driver binaan; selain itu kosong.
    const lihat = p === "head" ? semua : p === "admin" ? { Admin: Admin.filter((x) => x.uid === saya), Head: [], Ops: [], Driver: [] }
      : p === "ops" ? { Admin: [], Head: [], Ops: Ops.filter((x) => x.uid === saya), Driver: Driver.filter((x) => x.pembinaUid === saya) } : { Admin: [], Head: [], Ops: [], Driver: [] };
    Object.values(lihat).forEach((a) => a.sort((x, y) => (y.skor == null ? -1 : y.skor) - (x.skor == null ? -1 : x.skor)));
    const edukasi = lihat.Driver.filter((x) => x.skor != null && x.skor < 70);
    return { lihat, semua, edukasi, jumlahJob: jobs.length };
  }

  const warna = (v) => (v == null ? "var(--border)" : v >= 85 ? "var(--success)" : v >= 70 ? "var(--accent)" : "var(--danger)");
  const ring = (v) => `<div class="dkt-ring" style="--w:${warna(v)};--p:${v == null ? 0 : v}%"><span>${v == null ? "–" : v}</span></div>`;
  const bar = (v, l) => `<div class="dkt-m"><div class="dkt-m__t"><span>${e(l)}</span><b>${v == null ? "–" : v + "%"}</b></div><div class="dkt-bar"><i style="width:${v == null ? 0 : v}%;background:${warna(v)}"></i></div></div>`;
  // Satu baris keterangan tetap ada (walau kosong) agar tinggi kartu sama.
  const ket = (k) => (k.pembinaUid !== undefined ? (k.pembina ? `<span>Ops pembina:</span> <span data-no-i18n>${e(k.pembina)}</span>` : "<span>Belum ada Ops pembina</span>") : k.binaan != null ? `<span>Driver binaan:</span> <span data-no-i18n>${k.binaan}</span>` : "&nbsp;");
  const kartuHtml = (k, label) => { const n = k.nama + (k.sub ? " · " + k.sub : ""); return `<div class="dkt-kartu"><div class="dkt-h">${ring(k.skor)}<div class="dkt-nm"><b data-no-i18n title="${e(n)}">${e(n)}</b><span class="dkt-mu">${ket(k)}</span></div></div>${label.map((l, i) => bar(k.ind[i], l)).join("")}</div>`; };

  /** HTML segmen Tim tracking; chip peran memakai role=tab agar animasi-progres jalan saat ditukar (ditangani pendengar di bawah). */
  function html(ctx) {
    const h = hitung(ctx), ada = PERAN.filter((p) => h.lihat[p].length);
    if (!ada.length) return `<div class="dkt"><div class="dkt-kosong">Belum ada data tim tracking pada periode ini.</div></div>`;
    const aktif = ada.includes((ctx || {}).chip) ? ctx.chip : ada[0];
    const chip = `<div class="dkt-chip" role="tablist">${ada.map((p) => `<button type="button" role="tab" class="${p === aktif ? "on" : ""}" aria-selected="${p === aktif}" data-dkt-p="${p}">${p}</button>`).join("")}</div>`;
    const sek = ada.map((p) => {
      const o = h.lihat[p], r = rata(o.map((x) => x.skor));
      const kep = `<div class="dkt-ring-k">${ring(r)}<div class="dkt-nm"><b><span>Skor ${p}:</span> <span data-no-i18n>${r == null ? "–" : r}</span></b><span class="dkt-mu">${{ Admin: "Pencatat order dan dokumen", Head: "Persetujuan dan tindak lanjut", Ops: "Lapangan dan edukasi driver", Driver: "Kepatuhan tautan (dibina Ops)" }[p]}</span></div></div>`;
      const al = p === "Driver" && h.edukasi.length ? `<div class="dkt-al" role="alert"><span>Driver perlu edukasi ulang:</span> ${h.edukasi.map((x) => `<b data-no-i18n>${e(x.nama)}</b>${x.pembina ? ` <small><span>Ops pembina:</span> <span data-no-i18n>${e(x.pembina)}</span></small>` : ""}`).join(", ")}</div>` : "";
      return `<section class="dkt-sek" data-dkt-s="${p}"${p === aktif ? "" : " hidden"}>${kep}${al}<div class="dkt-grid">${o.map((k) => kartuHtml(k, IND[p])).join("")}</div></section>`;
    }).join("");
    return `<div class="dkt">${chip}${sek}<div class="dkt-info">Skor = rata-rata indikator (hijau ≥85, oranye 70–84, merah &lt;70). Indikator bertanda – belum punya jejak di sistem dan tidak dihitung.</div></div>`;
  }

  if (akar && akar.document) {
    akar.document.addEventListener("click", (ev) => {
      const b = ev.target.closest && ev.target.closest("[data-dkt-p]"); if (!b) return;
      const w = b.closest(".dkt"); if (!w) return;
      w.querySelectorAll("[data-dkt-p]").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-selected", on); });
      w.querySelectorAll("[data-dkt-s]").forEach((s) => { s.hidden = s.dataset.dktS !== b.dataset.dktP; });
    });
  }
  const api = { hitung, html, IND };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else akar.DJKTim = api;
})(typeof window !== "undefined" ? window : this);
