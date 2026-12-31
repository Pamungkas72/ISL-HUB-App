/* Terbitkan quotation tiap lini (ID dan EN) lewat app-store asli dengan Firebase tiruan: nomor resmi harus didapat. Menjaga isi dokumen tetap berbentuk yang diterima Firestore (tanpa array di dalam array). Jalankan: node tests/asap/uji-terbit.js */
const path = require('path'), { chromium } = require('playwright'), R = path.join(__dirname, '..', '..');
const { pasang } = require(R + '/tests/audit/firebase-tiruan.js'), { awal } = require(R + '/tests/audit/data-contoh.js'), { tunggu, pindah } = require(R + '/tests/audit/audit-tema.js');
const ISI = {
  distribusi_kecil: "const r=(a,t,x)=>({asal:a,tujuan:t,service:'Express',tkbm:'Termasuk',asuransi:'',ket:'Termasuk tol',h:{CDE:650000,CDD:850000},...x});s.bodies.boxdry={on:true,skema:'tetap',rows:[r('Jakarta (Gudang Marunda)','Bekasi'),r('Jakarta (Gudang Marunda)','Bogor')]};s.bodies.bak={on:true,skema:'pasangan',rows:[r('Cibitung','Tangerang',{drop:['Serpong','BSD']})]};s.dropTarif=150000",
  gudang: 's.t.chill=30000;s.t.frozen=650000;s.t.hGab=35000;s.t.label=1500', gudang_plb: 's.t.bcIn=1000000;s.t.cc20a=500000;s.t.cc20b=400000',
  depo: 's.rows[0].slice(0,2).forEach(r=>{r.on=true;r.h20=100000;r.h40=150000})', customs_clearance: 's.pilih={b6:{},b7:{},b9:{},b11:{},b12:{},b14:{}}', open_yard: 's.rows[0].jual=45000;s.rows[1].on=true;s.rows[1].jual=2500000',
  sewa_container_empty: 's.rows[0][0].harian=75000;s.rows[0][0].bulanan=1500000', sewa_unit: "s.opsi={...s.opsi,masa:'12 bulan'};s.rows[0]=[{tipe:'CDD Long',tahun:'2022',model:'',kub:'20',tonase:'4',tarif:11500000,deposit:23000000,driver:4500000,jumlah:'1',ket:'Box'}]",
  trucking_trailer: "const R=(rute,h20,h40,bnt,ket,drop,hd)=>({g:'g'+rute+bnt,rute,h20,h40,bnt:bnt||'',hd:hd||'',ket:ket||'',drop});s.off={};s.rows[0]=[R('Cakung, Jakarta Timur',1350000,1700000),R('Cikarang, Bekasi',1900000,2350000),R('Karawang',2400000,2900000),R('Cibitung, Bekasi',1600000,2000000),R('Cileungsi, Bogor',2100000,2600000)];s.rows[1]=[R('Depo Marunda → Tanjung Priok',750000,950000),R('Depo Cakung → Tanjung Priok',900000,1150000),R('Tanjung Priok → Depo Cikarang',1450000,1800000)];s.rows[2]=[R('Jakarta → Surabaya',9500000,11500000,'','include solar dan tol'),R('Jakarta → Medan',14500000,17500000,'','via Tol Trans Sumatera, include solar dan tol'),R('Jakarta → Semarang',11900000,14500000,'','include solar dan tol',['Surabaya','Malang']),R('Jakarta → Cirebon',7000000,8500000,'','include solar dan tol',['Semarang'])];s.opsi.dropTarif=150000;",
  freight_forwarding: "s.info={...s.info,pol:'Shanghai (PVG)',pod:'Jakarta (CGK)',pickup:'Songjiang',delivery:'Cikarang',commodity:'Spare part mesin',berat:'500',volume:'3'};const B=(n,t,c)=>({id:n,nama:n,satuan:'Per Shipment',p:null,cur:c||'IDR',qty:null,tarif:t,ket:''});s.kurs.USD={ref:16500};s.susun['intl|Impor|Laut|FCL']=[{id:'a',judul:'Freight charge',def:0,rows:[B('Ocean freight',650,'USD')]},{id:'b',judul:'Local charges',def:null,rows:[B('Handling',1500000)]}];" };
(async () => {
  const gagal = [], b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(), err = []; p.on('pageerror', e => err.push(e.message));
  await pasang(p, R + '/public', { awal, bahasa: 'id' }); await p.goto('http://isl.test/app.html#quotation'); await tunggu(p, 2500); await pindah(p, 'quotation');
  for (const [lini, fn] of Object.entries(ISI)) for (const bhs of ['id', 'en']) {
    const h = await p.evaluate(async ([lini, fn, bhs]) => {
      const { _Q: Q, _R: R, _Repo: Repo } = window.__qt; Q.edit = null; window.__qt.baru('c1'); const e = Q.edit; window.ISLFL.terapkanAwal(e, lini); new Function('s', fn)(e.formLini.s); window.ISLFL.sinkron(e); Object.assign(e, { bahasa: bhs, judul: 'Uji terbit' });
      const lama = e.nomor, m = R.bangunModel(e, null), blok = (m.fl && m.fl.blok || []).length;
      try { await Repo.simpanDraf(e); const x = await Repo.kirim(Repo.baca(e.id)); return { nomor: !lama && x.nomor, blok, status: x.status }; } catch (er) { return { galat: er.message, blok }; }
    }, [lini, fn, bhs]);
    if (!h.nomor || h.status !== 'terkirim') gagal.push(`${lini} ${bhs}: ${JSON.stringify(h)}`); else if (fn && !h.blok) gagal.push(`${lini} ${bhs}: isian tidak masuk dokumen`);
  }
  if (err.length) gagal.push('galat JS: ' + err.join(' | ')); await b.close();
  console.log(gagal.length ? 'UJI TERBIT GAGAL:\n - ' + gagal.join('\n - ') : 'UJI TERBIT LOLOS'); process.exit(gagal.length ? 1 : 0);
})();
