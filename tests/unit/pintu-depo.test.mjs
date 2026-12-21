// Jalankan: node tests/unit/pintu-depo.test.mjs
// Kontrak portal ↔ DEPO: alamat serah terima, pemilihan chip, dan kesesuaian berkas dengan dokumen kontrak.
import { readFileSync } from "node:fs";
import { ALAMAT_DEPO, ABSEN_DEPO_AKTIF, KONFIG_DEPO, basisDepo, alamatSerahTerima, chipAwal } from "../../public/js/pintu-depo.js";
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : JSON.stringify(a) + " != " + JSON.stringify(b)); };
const KODE = "A".repeat(43), baca = (p) => readFileSync(new URL("../../" + p, import.meta.url), "utf8");
eq("alamat DEPO https tanpa query", [ALAMAT_DEPO.startsWith("https://"), new URL(ALAMAT_DEPO).search], [true, ""]);
eq("serah terima: kode di fragmen, bukan query", alamatSerahTerima(KODE, "https://d.example.test/"), "https://d.example.test/serah-terima#k=" + KODE);
eq("kode salah bentuk ditolak", [alamatSerahTerima("pendek"), alamatSerahTerima(KODE + "!"), alamatSerahTerima("")], ["", "", ""]);
eq("basis tidak aman ditolak", [basisDepo("http://d.example.test/"), basisDepo("javascript:1"), basisDepo("https://u:p@d.example.test/"), basisDepo("bukan url")], ["", "", "", ""]);
eq("query dan hash basis dibuang", basisDepo("https://d.example.test/?x=1#a"), "https://d.example.test/");
eq("chip dari alamat dan ingatan", [chipAwal("#depo", ""), chipAwal("#isl", "depo"), chipAwal("", "depo"), chipAwal("", ""), chipAwal("#x", "")], ["depo", "isl", "depo", "isl", "isl"]);
// Kontrak (dokumen DEPO): urutan chip, tanpa tombol sidik jari/absen di panel DEPO, tanpa tautan "lanjut ke aplikasi DEPO", kode tidak di query.
const html = baca("public/index.html"), depo = html.slice(html.indexOf('id="pintu-depo"'), html.indexOf('id="pintu-isl"'));
eq("urutan chip kontrak", [...html.matchAll(/class="mob-chip[^"]*" data-modul="(\w+)"/g)].map((m) => m[1]), ["isl", "depo", "m3", "m4", "m5"]);
eq("panel DEPO: form masuk, Absen hari ini tersembunyi bawaan, tanpa sidik jari", [/id="dp-form"/.test(depo), /<button[^>]*class="login-absen hidden"[^>]*id="dp-absen"/.test(depo), /bio-ik|btn-bio/.test(depo)], [true, true, false]);
eq("serah terima ke layar absen: hanya nilai absen", [alamatSerahTerima(KODE, "https://d.example.test/", "absen"), alamatSerahTerima(KODE, "https://d.example.test/", "x")], ["https://d.example.test/serah-terima#k=" + KODE + "&ke=absen", "https://d.example.test/serah-terima#k=" + KODE]);
eq("tombol Absen DEPO mati bawaan", ABSEN_DEPO_AKTIF, false);
eq("tanpa tombol pindah aplikasi", /lanjut ke aplikasi/i.test(html + baca("public/js/login-pintu.js")), false);
eq("kode tidak ke query string", /[?&]k=/.test(baca("public/js/login-depo.js")), false);
eq("konfigurasi DEPO publik: proyek depo-isl-1, tanpa rahasia lain", [KONFIG_DEPO.projectId, Object.keys(KONFIG_DEPO).sort().join()], ["depo-isl-1", "apiKey,authDomain,messagingSenderId,projectId,storageBucket"]);
process.exit(gagal ? 1 : 0);
