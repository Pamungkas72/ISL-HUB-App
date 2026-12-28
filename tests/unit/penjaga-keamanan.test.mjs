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
cek("workflow yang memakai secret tidak berjalan di pull request", wf.filter(([, s]) => /secrets\.(?!GITHUB_TOKEN)/.test(s) && /^\s+pull_request:/m.test(s)).map(([f]) => f));

const st = tanpaKomentar(baca("storage.rules")), fs = tanpaKomentar(baca("firestore.rules"));
cek("Storage tanpa aturan umum (folder baru wajib punya match)", [...st.matchAll(/match (\/\{[^\s]+)/g)].map((m) => m[1]));
cek("Firestore tanpa aturan umum yang membuka", [...fs.matchAll(/match \/\{\w+=\*\*\}\s*\{([^}]*)\}/g)].map((m) => m[1].trim()).filter((i) => !/^allow read, write: if false;?$/.test(i)));

const TANPA_LOGIN = ["bagi-berkas.js"]; // callable publik bertoken; tambah hanya setelah tinjauan keamanan
const fn = daftar("functions/").filter((f) => f.endsWith(".js")).map((f) => [f, baca(`functions/${f}`)]);
cek("callable memakai pemeriksaan sesi bersama", fn.filter(([f, s]) => /onCall\(|bungkus\(async/.test(s) && !TANPA_LOGIN.includes(f) && !/require\("\.\/(?:sesi|hitung-rute)"\)/.test(s)).map(([f]) => f));
cek("email master hanya di functions/sesi.js", fn.filter(([f, s]) => f !== "sesi.js" && /codcodan1/.test(s)).map(([f]) => f));

cek("AGENTS.md menunjuk ke CLAUDE.md", /CLAUDE\.md/.test(baca("AGENTS.md")) ? [] : ["AGENTS.md"]);
cek("rincian celah tidak kembali ke repo publik", ["docs/keamanan/temuan-terbuka.md", "docs/keamanan/tugas-pemilik-keamanan.md"].filter((p) => existsSync(new URL(p, akar))));
process.exit(gagal ? 1 : 0);
