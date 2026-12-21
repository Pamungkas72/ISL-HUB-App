// Jalankan: node tests/unit/kontrak-login.test.mjs
// Kontrak mesin login (docs/kesepakatan/login-satu-portal.md, sama di repo DEPO): bidang, aksi tambahan, urutan chip, teks tetap ID/EN.
import { readFileSync } from "node:fs";
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : JSON.stringify(a) + " != " + JSON.stringify(b)); };
const baca = (p) => readFileSync(new URL("../../" + p, import.meta.url), "utf8");
const K = JSON.parse(baca("docs/kesepakatan/login-satu-portal.md").match(/```json kontrak-login\n([\s\S]*?)```/)[1]);
const html = baca("public/index.html"), form = html.match(/<form id="login-form"[\s\S]*?<\/form>/)[0], en = baca("public/js/i18n-en.js");
eq("bidang dan tombol berurutan", [...form.matchAll(/<(?:input|button)[^>]*\bid="([^"]+)"/g)].map((m) => m[1]).filter((i) => !K.aksiTambahan.includes(i)), [...K.bidangUrut, K.tombolMasuk]);
eq("sidik jari dan Absen tersembunyi bawaan", K.aksiTambahan.map((id) => new RegExp(`<button[^>]*class="[^"]*\\bhidden\\b[^"]*"[^>]*id="${id}"`).test(form)), K.aksiTambahan.map(() => true));
eq("Absen di bawah sidik jari di bawah Masuk", form.indexOf('id="btn-submit"') < form.indexOf('id="btn-bio"') && form.indexOf('id="btn-bio"') < form.indexOf('id="btn-absen"'), true);
eq("urutan chip", [...html.matchAll(/class="mob-chip[^"]*" data-modul="(\w+)"/g)].map((m) => m[1]), K.chipUrut.map((c) => c.replace("chip-", "")));
eq("teks tetap ID/EN", Object.entries(K.kamusTetap).map(([k, [id, e]]) => id === e || en.includes(`"${id}": "${e}"`)), Object.keys(K.kamusTetap).map(() => true));
process.exit(gagal ? 1 : 0);
