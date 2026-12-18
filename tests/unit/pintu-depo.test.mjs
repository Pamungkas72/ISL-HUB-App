// Jalankan: node tests/unit/pintu-depo.test.mjs
// Tujuan chip DEPO ISL: hanya dari konstanta, hanya https, tanpa kredensial/query/hash.
import { URL_APLIKASI_DEPO, tujuanDepo } from "../../public/js/pintu-depo.js";
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : JSON.stringify(a) + " != " + JSON.stringify(b)); };
eq("konstanta terisi dan lolos daftar putih", tujuanDepo(), URL_APLIKASI_DEPO);
eq("konstanta: https tanpa query", [URL_APLIKASI_DEPO.startsWith("https://"), new URL(URL_APLIKASI_DEPO).search], [true, ""]);
eq("kosong: tidak ada tujuan", tujuanDepo(""), "");
eq("https valid", tujuanDepo("https://depo.example.test/app/"), "https://depo.example.test/app/");
eq("query dan hash dibuang", tujuanDepo("https://depo.example.test/?x=1#a"), "https://depo.example.test/");
eq("selain https ditolak", [tujuanDepo("http://depo.example.test/"), tujuanDepo("javascript:alert(1)"), tujuanDepo("//depo.example.test/"), tujuanDepo("data:text/html,x")], ["", "", "", ""]);
eq("kredensial di URL ditolak", tujuanDepo("https://u:p@depo.example.test/"), "");
eq("alamat rusak", tujuanDepo("bukan url"), "");
process.exit(gagal ? 1 : 0);
