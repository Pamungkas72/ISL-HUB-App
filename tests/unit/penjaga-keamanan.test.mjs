// Jalankan: node tests/unit/penjaga-keamanan.test.mjs. Penjaga aturan "Keamanan agen AI dan rantai pasok" di CLAUDE.md (tanpa dependensi).
import { readFileSync, readdirSync, existsSync } from "node:fs";
const akar = new URL("../../", import.meta.url), baca = (p) => readFileSync(new URL(p, akar), "utf8"), daftar = (p) => readdirSync(new URL(p, akar));
let gagal = 0; const cek = (nama, salah) => { if (salah.length) gagal++; console.log(salah.length ? "GAGAL" : "LULUS", nama, salah.join(" | ")); };
const tanpaKomentar = (s) => s.split("\n").filter((b) => !/^\s*(#|\/\/)/.test(b)).join("\n");

const wf = daftar(".github/workflows/").map((f) => [f, tanpaKomentar(baca(`.github/workflows/${f}`))]);
const pelanggar = (re) => wf.flatMap(([f, s]) => s.split("\n").filter((b) => re.test(b)).map((b) => `${f}: ${b.trim().slice(0, 90)}`));
cek("workflow tidak mengunggah artifact; workflow uji tidak menulis ringkasan (repo publik)", [...pelanggar(/upload-artifact/), ...pelanggar(/GITHUB_STEP_SUMMARY/).filter((b) => b.startsWith("tes-"))]);
cek("action dikunci ke SHA commit", pelanggar(/uses:(?!\s*\.\/)(?!\s*\S+@[0-9a-f]{40}\b)/));
cek("paket hanya dari lockfile", pelanggar(/\bnpm (?:\S+ )*(?:install|i|add)\b|\bnpx (?:-y|--yes)\b|(?:curl|wget)[^|]*\|\s*(?:ba|z)?sh\b/));
cek("tanpa pemicu yang memberi rahasia ke orang luar", pelanggar(/pull_request_target|issue_comment|workflow_run/));
cek("isi event GitHub tidak dirangkai ke perintah", pelanggar(/\$\{\{\s*github\.(?:event\.(?:issue|pull_request|comment|review|head_commit|commits)|head_ref)/));
cek("semua workflow menetapkan permissions", wf.filter(([, s]) => !/^permissions:/m.test(s)).map(([f]) => f));
cek("workflow yang memakai secret tidak berjalan di pull request", wf.filter(([, s]) => /secrets\.(?!GITHUB_TOKEN)/.test(s) && /\bpull_request\b/.test(s)).map(([f]) => f));

const st = tanpaKomentar(baca("storage.rules")), fs = tanpaKomentar(baca("firestore.rules"));
cek("Storage tanpa aturan umum (folder baru wajib punya match)", [...st.matchAll(/match\s+(\/\{[^\s]+)/g)].map((m) => m[1]));
// Koleksi berjoker hanya blok /{kol}/{id} yang sudah ditinjau; blok joker lain dan joker rekursif wajib tertutup.
cek("Firestore tanpa aturan umum yang membuka", [...fs.matchAll(/match\s+(\S*\{\w+=\*\*\}|\/\{\w+\}\/\S*)\s*\{([^}]*)\}/g)].filter((m) => m[1] !== "/{kol}/{id}" && !/^\s*allow read, write: if false;?\s*$/.test(m[2])).map((m) => m[1]));
cek("hanya satu blok /{kol}/{id}", (fs.match(/match\s+\/\{kol\}/g) || []).length === 1 ? [] : ["jumlah berubah"]);

// Callable publik (bertoken, sebelum login) atau yang memeriksa sesi sendiri dengan jam uji (ingatkanPicDJ). Tambah hanya setelah tinjauan keamanan.
const TANPA_LOGIN = ["djBagiBerkas", "djDriver", "djPantau", "cariLogin", "cekUsernameDaftar", "passkeyMasukMulai", "passkeyMasukVerifikasi", "ingatkanPicDJ"];
const fn = daftar("functions/").filter((f) => f.endsWith(".js")).map((f) => [f, baca(`functions/${f}`)]);
const callable = fn.flatMap(([f, s]) => s.split(/^(?=(?:exports\.|const )\w+ = )/m).map((b) => [f, b, /^(?:exports\.|const )(\w+) = (?:onCall|onCallJelas|bungkus|HR\.bungkus|jelas)\(/.exec(b)]).filter((x) => x[2]));
cek("tiap callable memeriksa sesi", callable.filter(([, b, m]) => !TANPA_LOGIN.includes(m[1]) && !/\b(?:wajibSesi|wajibMaster|wajibLogin|pemanggil|pemanggilKelola|bolehKelola)\(/.test(b)).map(([f, , m]) => `${f}:${m[1]}`));
cek("semua callable terbaca penjaga", callable.length >= 40 ? [] : [`hanya ${callable.length}`]);
cek("email master hanya di functions/sesi.js", fn.filter(([f, s]) => f !== "sesi.js" && /codcodan1/.test(s)).map(([f]) => f));

cek("AGENTS.md menunjuk ke CLAUDE.md", /CLAUDE\.md/.test(baca("AGENTS.md")) ? [] : ["AGENTS.md"]);
cek("rincian celah tidak kembali ke repo publik", ["docs/keamanan/temuan-terbuka.md", "docs/keamanan/tugas-pemilik-keamanan.md"].filter((p) => existsSync(new URL(p, akar))));
process.exit(gagal ? 1 : 0);
