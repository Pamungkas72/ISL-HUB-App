// Jalankan: node tests/unit/tanda-tangan-email.test.js
const T = require("../../functions/tanda-tangan-email.js");
const { kirim, kirimUji } = require("../../functions/dailyjob-email-kirim-isi.js");
let gagal = 0; const cek = (n, ok) => { if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n); };
(async () => {
  const h0 = T.ttdHtml(null, "id");
  cek("bawaan: nama, telepon, email, alamat", ["Ega Mulya Pamungkas", "(021) 2249 5947", "market@indosukseslogistik.com", "Tanjung Priok", "#F7941D", "max-width:620px", "logo-isl.png"].every((x) => h0.includes(x)));
  cek("bawaan: WA kosong, tombol dan baris WA tersembunyi", !h0.includes("wa.me") && !h0.includes("WA +"));
  cek("bawaan: 10 layanan", T.LAYANAN.every((x) => h0.includes(x[2].replace("&", "&amp;"))) && T.KUNCI_LAYANAN.length === 10);
  cek("tanpa JS/CSS luar", !/<script|<link|<style/i.test(h0));
  const x = T.ttdHtml({ nama: "<script>alert(1)</script>", jabatan: '"><img src=x>', alamat: "A & B", wa: "0812-3456-789" }, "id");
  cek("HTML disaring", !x.includes("<script>") && !x.includes("<img src=x>") && x.includes("&lt;script&gt;") && x.includes("A &amp; B"));
  cek("WA: tombol dengan nomor 62 dan pesan terisi", x.includes("https://wa.me/628123456789?text=Halo%2C%20saya%20ingin%20minta%20penawaran%20layanan%20ISL") && x.includes("Minta penawaran via WhatsApp"));
  const f = T.ttdHtml({ layanan: ["depo", "customs", "bukan-kunci"] }, "id");
  cek("layanan disaring", f.includes("Depo Container") && f.includes("Customs Clearance") && !f.includes("Open Yard") && !f.includes("Gudang PLB"));
  cek("layanan kosong: blok disembunyikan", !T.ttdHtml({ layanan: [] }, "id").includes("LAYANAN KAMI"));
  const en = T.ttdHtml({ wa: "0812345678", jabatan: "Marketing", jabatanEn: "Sales Executive" }, "en");
  cek("English: label dan jabatan EN", en.includes("OUR SERVICES") && en.includes("Request a quote via WhatsApp") && en.includes("Sales Executive") && !en.includes("LAYANAN KAMI") && en.includes("Container Depot"));
  const t = T.ttdTeks({ wa: "0812345678" }, "id");
  cek("teks: kontak dan tautan WA", t.includes("Ega Mulya") && t.includes("https://wa.me/62812345678") && !/<[a-z]/i.test(t));
  cek("teks: WA kosong tanpa tautan", !T.ttdTeks(null, "en").includes("wa.me"));
  const s = T.susun("Halo <b>\nbaris dua\n\nParagraf dua", null, "id");
  cek("susun: isi di-escape, paragraf, teks asli dipertahankan", s.html.includes("Halo &lt;b&gt;<br>baris dua") && s.html.split("<p ").length === 3 && s.text.startsWith("Halo <b>\nbaris dua\n\nParagraf dua\n\n--"));
  // pengirim
  let req; const ok = async (u, o) => { req = JSON.parse(o.body); return { ok: true }; };
  const d = { jobId: "j1", tahap: "terkirim", ke: "a@b.co", subjek: "S", isi: "Isi surat", status: "antre" };
  await kirim(d, "K", ok, null, null);
  cek("kirim: html + text dengan tanda tangan bawaan", req.text.startsWith("Isi surat") && req.text.includes("Ega Mulya") && req.html.includes("Isi surat") && req.html.includes("F7941D") && req.reply_to === "market@indosukseslogistik.com");
  await kirim({ ...d, bahasa: "en" }, "K", ok, null, { wa: "0811111111" });
  cek("kirim: bahasa antrean en, pengaturan dipakai", req.html.includes("Request a quote via WhatsApp") && req.html.includes("628111111") && req.text.includes("Our services"));
  await kirim(d, "K", ok);
  cek("kirim tanpa ttd: perilaku lama (teks saja)", req.text === "Isi surat" && !("html" in req));
  await kirimUji("a@b.co", "S", "Isi uji", "K", ok, null, null, "id");
  cek("kirimUji: html + text", req.html && req.text.includes("Isi uji") && req.text.includes("Ega Mulya"));
  // pemuat
  let n = 0; const db = { doc: (p) => ({ get: async () => { n++; return p === "pengaturan_umum/tanda_tangan_email" ? { exists: true, data: () => ({ nama: "Budi" }) } : { exists: false }; } }) };
  T.hapusCache(); const a = await T.muat(db, 1000), b = await T.muat(db, 1000 + 60e3), c = await T.muat(db, 1000 + 6 * 60e3);
  cek("pemuat: cache 5 menit", a.nama === "Budi" && b === a && c.nama === "Budi" && n === 2);
  T.hapusCache(); cek("pemuat: tanpa dokumen = null (bawaan)", (await T.muat({ doc: () => ({ get: async () => ({ exists: false }) }) }, 1)) === null);
  T.hapusCache(); cek("pemuat: galat baca = null, tidak melempar", (await T.muat({ doc: () => ({ get: async () => { throw new Error("x"); } }) }, 1)) === null);
  cek("salinan klien identik dengan versi functions", require("fs").readFileSync(__dirname + "/../../functions/tanda-tangan-email.js", "utf8") === require("fs").readFileSync(__dirname + "/../../public/js/tanda-tangan-email.js", "utf8"));
  process.exit(gagal ? 1 : 0);
})();
