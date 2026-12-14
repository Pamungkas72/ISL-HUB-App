// CSP skrip tanpa 'unsafe-inline' (review keamanan 14 Des 2026): setiap <script> inline di public/*.html wajib punya hash sha256 di
// firebase.json dan public/_headers, dan tidak ada atribut on* di HTML. Ubah skrip inline = perbarui hash (node tests/asap/uji-csp.js --tulis).
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const akar = path.join(__dirname, "../.."), pub = path.join(akar, "public");
const hash = new Set(), galat = [];
for (const f of fs.readdirSync(pub).filter((n) => n.endsWith(".html"))) {
  const s = fs.readFileSync(path.join(pub, f), "utf8");
  for (const m of s.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)) if (!/\ssrc=/.test(m[1] || "")) hash.add(`'sha256-${crypto.createHash("sha256").update(m[2]).digest("base64")}'`);
  if (/<[^>]+\son[a-z]+=/i.test(s.replace(/<script[\s\S]*?<\/script>/g, ""))) galat.push(`${f}: atribut on* di HTML (pakai addEventListener)`);
}
const srcBaru = (csp) => csp.replace(/script-src [^;]*/, (x) => "script-src " + x.slice(11).split(" ").filter((t) => t && !t.startsWith("'sha256-") && t !== "'unsafe-inline'").concat([...hash].sort()).join(" "));
const fj = path.join(akar, "firebase.json"), hd = path.join(pub, "_headers");
const cspFj = JSON.parse(fs.readFileSync(fj, "utf8")).hosting.headers.flatMap((h) => h.headers).find((h) => h.key === "Content-Security-Policy").value;
const cspHd = (fs.readFileSync(hd, "utf8").match(/Content-Security-Policy: (.*)/) || [])[1] || "";
if (process.argv.includes("--tulis")) {
  fs.writeFileSync(fj, fs.readFileSync(fj, "utf8").replace(cspFj, srcBaru(cspFj)));
  fs.writeFileSync(hd, fs.readFileSync(hd, "utf8").replace(cspHd, srcBaru(cspHd)));
  console.log("Hash CSP diperbarui:", [...hash].join(" ")); process.exit(0);
}
for (const [nama, csp] of [["firebase.json", cspFj], ["public/_headers", cspHd]]) {
  const src = (csp.match(/script-src ([^;]*)/) || [])[1] || "";
  if (src.includes("'unsafe-inline'")) galat.push(`${nama}: script-src masih 'unsafe-inline'`);
  for (const h of hash) if (!src.includes(h)) galat.push(`${nama}: hash skrip inline belum ada ${h} (jalankan node tests/asap/uji-csp.js --tulis)`);
}
if (cspFj !== cspHd) galat.push("CSP firebase.json dan public/_headers berbeda");
if (galat.length) { console.error("GAGAL uji CSP:\n- " + galat.join("\n- ")); process.exit(1); }
console.log(`Uji CSP lolos: ${hash.size} skrip inline ber-hash, tanpa 'unsafe-inline'.`);
