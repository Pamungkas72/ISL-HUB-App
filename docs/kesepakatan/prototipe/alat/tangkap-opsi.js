// Tangkap tab prototipe dengan pilihan simulasi: node tangkap-opsi.js <index.html> <id> <keluaran-prefix> <lebar> "k=v,k=v" ["k=v,..."...]  (satu gambar per set pilihan; cetak jumlah lembar dan galat)
const { chromium } = require('playwright');
(async () => { const [,, url, id, out, w, ...sets] = process.argv; const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: 1200 } }); const err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (m.type() === 'error') err.push(m.text()); });
 await p.goto('file://' + url + '#' + id); await p.waitForTimeout(800);
 for (let i = 0; i < sets.length; i++) { for (const kv of sets[i].split(',').filter(Boolean)) { const [k, v] = kv.split('='); await p.click(`.ob[data-k="${k}"][data-v="${v}"]`); await p.waitForTimeout(250); }
  const n = await p.locator('.lembar').count(); const ov = await p.evaluate(() => [...document.querySelectorAll('.lembar .isl-body')].map(e => e.scrollHeight - e.clientHeight));
  await p.locator('#lihat').screenshot({ path: `${out}-${i}.png` }); console.log(i, sets[i], 'lembar', n, 'luapan', ov.join(',')); }
 console.log(err.join('\n') || 'tanpa galat'); await b.close(); })();
