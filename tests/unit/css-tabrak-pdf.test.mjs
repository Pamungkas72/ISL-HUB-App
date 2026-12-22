// Kelas sel PDF tidak boleh dipakai selektor telanjang di CSS aplikasi (kasus .ct-b Daily Job yang merusak tabel Catatan Gudang).
import { readFileSync, readdirSync } from "node:fs";
const kelas = new Set(["formulir-lini", "app-core"].flatMap((f) => [...readFileSync(`public/js/${f}.js`, "utf8").matchAll(/kls: '([a-z][\w-]*)'/g)].map((m) => m[1])));
const salah = readdirSync("public/css").flatMap((f) => [...readFileSync(`public/css/${f}`, "utf8").matchAll(/(?:^|[},])\s*\.([a-z][\w-]*)\s*(?=[,{])/gm)].filter((m) => kelas.has(m[1])).map((m) => `${f}: .${m[1]}`));
if (!kelas.has("ct-b") || salah.length) { console.error("GAGAL tabrakan kelas CSS dengan sel PDF:", salah); process.exit(1); }
console.log("OK: kelas sel PDF tidak tertimpa CSS aplikasi");
