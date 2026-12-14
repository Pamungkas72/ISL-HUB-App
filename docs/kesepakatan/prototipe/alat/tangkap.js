// Tangkap layar prototipe: node tangkap.js <index.html> <keluaran.png> <lebar> <tinggi> [hash]; FULL=1 untuk halaman penuh. Keluaran "ok" = tanpa galat JS.
const { chromium } = require('playwright');
(async () => { const [,, url, out, w, h, hash] = process.argv; const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +h } }); const err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (m.type() === 'error') err.push(m.text()); });
 await p.goto('file://' + url + (hash ? '#' + hash : '')); await p.waitForTimeout(800); await p.screenshot({ path: out, fullPage: process.env.FULL === '1' }); console.log(err.join('\n') || 'ok'); await b.close(); })();
