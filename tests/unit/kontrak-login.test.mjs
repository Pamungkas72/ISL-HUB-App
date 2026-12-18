// Jalankan: node tests/unit/kontrak-login.test.mjs. Kontrak mesin dari docs/kesepakatan/login-satu-portal.md (sama dengan repo DEPO).
import { readFileSync } from "node:fs";
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : JSON.stringify(a) + " != " + JSON.stringify(b)); };
const baca = (p) => readFileSync(new URL("../../" + p, import.meta.url), "utf8");
const K = JSON.parse(baca("docs/kesepakatan/login-satu-portal.md").match(/```json kontrak-login\n([\s\S]*?)```/)[1]);
const html = baca("public/index.html"), en = baca("public/js/i18n-en.js");
const ids = (f) => [...f.matchAll(/<(?:input|button)[^>]*\bid="([^"]+)"/g)].map((m) => m[1]);
const isl = html.match(/<form id="login-form"[\s\S]*?<\/form>/)[0], depo = html.match(/<form id="dp-form"[\s\S]*?<\/form>/)[0];
eq("ISL HUB: bidang dan tombol sesuai kontrak", ids(isl).filter((i) => ![ "btn-bio" ].includes(i)).slice(0, 3), [...K.bidangUrut, K.tombolMasuk]);
eq("DEPO: bidang dan tombol setara kontrak", ids(depo), ["dp-email", "dp-password", "dp-submit"]);
eq("urutan chip", [...html.matchAll(/class="mob-chip[^"]*" data-modul="(\w+)"/g)].map((m) => m[1]), K.chipUrut.map((c) => c.replace("chip-", "")));
for (const [k, [id, e]] of Object.entries(K.kamusTetap)) eq("teks tetap " + k, [html.includes(id), en.includes(`"${id}": "${e}"`) || id === e], [true, true]);
eq("tombol kembali: pageshow membersihkan isian", /pageshow[\s\S]*bersihkan/.test(baca("public/js/login-pintu.js")), true);
process.exit(gagal ? 1 : 0);
