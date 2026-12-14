/* Pembantu halaman A4 prototipe: kop penuh (hal. 1), kop lanjutan, kaki "Hal i/n", TTD. Disalin dari keluaran renderDok asli (tema-b). */
window.DOKS = [];
window.Q2 = (() => {
  const L = () => window.__ISL_LOGO || '';
  const ik = {
    or: '<circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path>',
    al: '<path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"></path><circle cx="12" cy="10" r="2.6"></circle>',
    tl: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"></path>',
    em: '<rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="m3 7 9 6 9-6"></path>'
  };
  const it = (k, v, c = '') => `<span class="it${c}"><svg viewBox="0 0 24 24" aria-hidden="true">${ik[k]}</svg><span>${v}</span></span>`;
  const LAYANAN = ['Customs Clearance', 'Depo Container', 'Gudang &amp; PLB', 'Open Yard', 'Trucking', 'Sewa Unit &amp; Container', 'Freight Forwarding'];
  /* kontak akun penerbit (data contoh); di aplikasi diambil dari profil akun yang menerbitkan */
  const PENERBIT = { nama: 'Ega Mulya Pamungkas', wa: '0812-0000-1111', email: 'ega@indosukseslogistik.com' };
  const rp = n => `<em class="rp">Rp</em>${Number(n).toLocaleString('id-ID')}`;
  /* o: { judul, sub, nomor, tgl, perihal, kepada, alamat, up, en } */
  const kop = o => `<div class="isl-kopA"><img class="lg" src="${L()}" alt=""><span class="dv"></span><div class="ki"><b>PT INDO SUKSES LOGISTIK</b><span class="tg">Integrated Logistics Services</span><div class="q2-ad"><span>Jl. Sulawesi No.01, Tanjung Priok, Jakarta Utara</span><br><span>(021) 2249 5947</span><em>·</em><span>market@indosukseslogistik.com</span></div></div></div><div class="isl-kopA-garis"></div><div class="q2-pl">${LAYANAN.map((x, i) => (i ? '<i></i>' : '') + `<span>${x}</span>`).join('')}</div>
<div class="isl-hd"><div><h1>${o.judul || (o.en ? 'Quotation Letter' : 'Surat Penawaran')}</h1>${o.en ? '' : `<div class="s">${o.sub || 'Quotation Letter'}</div>`}</div><div class="n"><small>${o.en ? 'Number' : 'Nomor'}</small><b>${o.nomor || '—'}</b><span>Jakarta, ${o.tgl || (o.en ? '12 December 2026' : '12 Desember 2026')}</span></div></div>
<div class="q2-kp"><span class="l">${o.en ? 'Subject' : 'Perihal'}</span><div class="rr pnp"><b class="q2-fit pr">${o.perihal || ''}</b><span class="u"><span class="l">${o.en ? 'Tax ID (NPWP)' : 'NPWP'}</span><b class="q2-fit">${o.npwp || '01.234.567.8-901.000'}</b></span></div><span class="l">${o.en ? 'To' : 'Kepada Yth.'}</span><div class="rr"><b class="q2-fit nm">${o.kepada || 'PT Sinar Makmur Abadi'}</b><span class="u"><span class="l">${o.en ? 'Attn' : 'UP'}</span><b class="q2-fit">${o.up || 'Budi Santoso'}</b></span></div><span class="l">${o.en ? 'Address' : 'Alamat'}</span><span class="q2-fit al">${o.alamat || 'Jl. Raya Cakung Cilincing No. 12, Jakarta Utara'}</span></div>`;
  const kop2 = o => `<div class="isl-kop2"><img class="lg2" src="${L()}" alt=""><div class="nm">PT INDO SUKSES LOGISTIK<small>Integrated Logistics Services</small></div><div class="k2"><b>${o.en ? 'Quotation Letter No.' : 'Surat Penawaran No.'} ${o.nomor || '—'}</b><span>${o.kepada || 'PT Sinar Makmur Abadi'} · ${o.en ? 'Continued' : 'Lanjutan'}</span></div></div>`;
  /* isi: array HTML per halaman (pemecahan halaman ditulis manual di prototipe) */
  const ikn = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ik[k]}</svg>`;
  const foot=(o,i,n)=>{const c=PENERBIT;return `<div class="isl-foot q2fC"><span class="kl">${o.en?'Quotation Letter No.':'Surat Penawaran No.'} ${o.nomor||'—'} · ${o.en?`Page ${i+1}/${n}`:`Hal ${i+1}/${n}`}</span><div class="chip"><span class="it">${ikn('tl')}${c.wa}</span><span class="it x" title="${c.email}">${ikn('em')}${c.email}</span></div></div>`};
  const halaman = (isi, o = {}) => isi.map((h, i) => `<div class="isl-page d0 tema-b${i ? ' isl-lanjut' : ''}"><div class="isl-top"></div><div class="isl-body">${i ? kop2(o) : kop(o)}${h}</div>${foot(o,i,isi.length)}<div class="isl-bot"></div></div>`);
  const ttd = (o = {}) => `<div class="isl-ttd"><div class="col"><div class="lbl"><b>${o.en ? 'Sincerely,' : 'Hormat kami,'}</b><br>PT Indo Sukses Logistik</div><div class="sg"></div><div class="rA">Ega Mulya Pamungkas</div><div class="rB">Marketing</div></div><div class="col tc tcB"><div class="lbl"><b>${o.en ? 'Approved by customer,' : 'Disetujui oleh customer,'}</b><br>${o.kepada || 'PT Sinar Makmur Abadi'}</div><div class="bx"><div class="sg">${o.en ? 'Signature &amp; company stamp' : 'Tanda tangan &amp; cap perusahaan'}</div><div class="gr"><div class="f w"><i></i><span>${o.en ? 'Name' : 'Nama'}</span></div><div class="f"><i></i><span>${o.en ? 'Position/Title' : 'Jabatan'}</span></div><div class="f"><i></i><span>${o.en ? 'Date' : 'Tanggal'}</span></div></div></div></div></div>`;
  const sk = (arr, mulai = 1) => arr.map((t, i) => `<div class="isl-ti"><span class="n">${mulai + i}.</span><span>${t}</span></div>`).join('');
  /* daftarkan dokumen: { id, grup:'project'|'lini', nama, ket, status:'baru'|'diseragamkan'|'tetap', halaman:[...], halamanEn:[...] } */
  const daftar = d => window.DOKS.push(d);
  /* kepala tetap: teks yang tidak muat mengecil bertahap (batas 8,6 px), sisanya dipotong "…" oleh line-clamp */
  const pas = akar => { akar.querySelectorAll('.q2-fit').forEach(e => { let z = parseFloat(getComputedStyle(e).fontSize); while (e.scrollHeight > e.clientHeight + 1 && z > 8.6) { z -= 0.3; e.style.fontSize = z + 'px'; }  });
    // Pita layanan: kecilkan huruf bila browser memperbesar teks sehingga tidak muat satu baris
    akar.querySelectorAll('.q2-pl').forEach(e => { let z = parseFloat(getComputedStyle(e).fontSize); while (e.scrollWidth > e.clientWidth + 1 && z > 5) { z -= 0.2; e.style.fontSize = z + 'px'; } }); };
  return { kop, kop2, halaman, ttd, sk, rp, daftar, pas };
})();
