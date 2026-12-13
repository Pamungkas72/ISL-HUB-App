// Cek tiap dokumen (ID+EN): kop pita layanan, kotak kepala, chip kontak di kaki semua halaman, TTD customer kotak formulir. Pakai: node cek-revisi.js <index.html absolut>
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('file://'+process.argv[2]);await p.waitForTimeout(500);
const ids=await p.evaluate(()=>DOKS.map(d=>d.id));const out=[];
for(const en of [false,true]){if(en)await p.click('#b-en');for(const id of ids){await p.evaluate(i=>{location.hash=i},id);await p.waitForTimeout(250);
out.push(await p.evaluate(([id,en])=>{const pg=[...document.querySelectorAll('#lihat .isl-page')];const s=pg[0];
const ok={hal:pg.length,pita:!!s.querySelector('.q2-pl'),kp:!!s.querySelector('.q2-kp'),kopB:!!s.querySelector('.q2-ad'),ttd:!!pg[pg.length-1].querySelector(".tcB .bx"),kaki:pg.every(x=>x.querySelector('.isl-foot.q2fC .chip')),namaDiKaki:pg.some(x=>/Marketing:/.test(x.querySelector('.isl-foot').textContent)),kontLama:!!document.querySelector('.q2-kt')};
const lulus=ok.pita&&ok.kp&&ok.ttd&&ok.kopB&&ok.kaki&&!ok.namaDiKaki&&!ok.kontLama;return (lulus?'OK ':'GAGAL ')+id+(en?' EN ':' ID ')+JSON.stringify(ok)},[id,en]))}}
console.log(out.join('\n'));await b.close()})()
