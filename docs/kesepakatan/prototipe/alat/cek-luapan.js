const { chromium } = require('playwright');
// Cek semua dokumen prototipe (HP 390 + desktop 1280, ID + EN): galat JS, gulir samping, isi lembar A4 meluap. Pakai: node cek-luapan.js [path index.html]
const FILE = 'file://' + require('path').resolve(process.argv[2] || __dirname + '/../quotation-seragam/index.html');
(async () => {
  const b = await chromium.launch();
  const hasil = [];
  for (const [nama, w, h] of [['HP', 390, 844], ['Desktop', 1280, 900]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    const galat = [];
    p.on('pageerror', e => galat.push(e.message));
    p.on('console', m => { if (m.type() === 'error') galat.push(m.text()); });
    await p.goto(FILE); await p.waitForTimeout(600);
    const ids = await p.evaluate(() => window.DOKS.map(d => d.id));
    const cek = async (label) => {
      const r = await p.evaluate(() => {
        const sw = document.documentElement.scrollWidth, iw = innerWidth;
        const bodies = [...document.querySelectorAll('.isl-body')].map(e => ({ s: e.scrollHeight, c: e.clientHeight }));
        const over = bodies.filter(x => x.s > x.c + 1);
        return { sw, iw, nBody: bodies.length, over: over.length, contoh: over[0] || null };
      });
      const lolos = r.sw <= r.iw && r.over === 0;
      const alasan = [];
      if (r.sw > r.iw) alasan.push(`scrollWidth ${r.sw} > ${r.iw}`);
      if (r.over) alasan.push(`${r.over}/${r.nBody} isl-body overflow (contoh s=${r.contoh.s} c=${r.contoh.c})`);
      return { label, lolos, alasan: alasan.join('; ') };
    };
    for (const id of ids) {
      await p.click(`.dk[data-id="${id}"]`); await p.waitForTimeout(250);
      const g = galat.length; const r = await cek(id);
      r.galatJS = galat.length; hasil.push({ layar: nama, ...r }); galat.length = 0;
    }
    await p.goto(FILE + '#project'); await p.waitForTimeout(500);
    await p.click('#b-en'); await p.waitForTimeout(300);
    const r = await cek('project (EN)'); r.galatJS = galat.length;
    hasil.push({ layar: nama, ...r }); galat.length = 0;
    await p.close();
  }
  await b.close();
  console.log(JSON.stringify(hasil, null, 1));
})();
