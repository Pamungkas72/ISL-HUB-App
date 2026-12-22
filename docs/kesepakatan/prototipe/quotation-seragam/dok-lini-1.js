{
  const r = Q2.rp;
  const buka = t => `<p class="isl-p">Dengan hormat,<br>Terima kasih atas kepercayaan Bapak kepada PT Indo Sukses Logistik. Menindaklanjuti permintaan penawaran Anda, bersama ini kami sampaikan ${t} sebagai berikut:</p>`;
  const tutup = '<p class="isl-p">Penawaran ini berlaku sampai dengan <b>12 Januari 2027</b>. Demikian penawaran ini kami sampaikan. Besar harapan kami dapat bekerja sama dengan Bapak. Apabila ada hal yang perlu didiskusikan, silakan menghubungi kami. Atas perhatian dan kepercayaannya, kami ucapkan terima kasih.</p>';
  const SK = '<div class="isl-h4">Syarat dan Ketentuan</div>';
  const bank = 'Ketentuan pembayaran: biaya layanan dibayarkan 30 hari setelah invoice dan bukti kegiatan diterima. Pembayaran hanya melalui transfer ke Bank Mandiri, No. Rek. 120-001117384-1, a.n PT Indo Sukses Logistik.';
  const sec = (h, b, k, m) => `<div class="q2-sec"><i>${h}</i><b>${b}</b>${k ? `<small>${k}</small>` : ''}${m ? `<span>${m}</span>` : ''}</div>`;
  const sat = s => `<small class="isl-sat">${s}</small>`;
  const nm = (n, s) => `<b>${n}</b>${s ? sat(s) : ''}`;
  const cg = (...w) => `<colgroup>${w.map(x => `<col style="width:${x}px">`).join('')}</colgroup>`;
  const hd = (...c) => `<thead><tr>${c.map((x, i) => `<th${i ? ' class="r"' : ''}>${x}</th>`).join('')}</tr></thead>`;
  const rw = (n, s, ...v) => `<tr><td>${nm(n, s)}</td>${v.map(x => `<td class="r">${r(x)}</td>`).join('')}</tr>`;
  const rw1 = (n, s, x) => `<tr><td>${nm(n, s)}</td><td class="r" colspan="2">${r(x)}</td></tr>`;
  const sc = w => { const k = 678 / w.reduce((a, b) => a + b, 0), v = w.map(x => Math.floor(x * k)); v[0] += 678 - v.reduce((a, b) => a + b, 0); return v; };
  const ktd = (w, h, body) => `<table class="isl-t isl-kartu g-b g-2">${cg(...sc(w))}${h}<tbody>${body}</tbody></table>`;
  const kt = (w, h, body) => `<table class="isl-t isl-kartu">${cg(...w)}${h}<tbody>${body}</tbody></table>`;

  /* 1. DEPO */
  const tutupDepo = tutup;
  const depoA = sec('A', 'Storage', 'Penyimpanan kontainer') + ktd([280, 203, 203], hd('Layanan', '20 ft', '40 ft'),
    rw('Storage empty', 'per kontainer per hari, 5 hari pertama gratis', 12000, 18000) + rw('Storage full', 'per kontainer per hari', 25000, 40000) + rw('Storage DG', 'per kontainer per hari, barang berbahaya', 45000, 70000))
    + sec('B', 'Handling', 'Lift on dan lift off') + ktd([280, 203, 203], hd('Layanan', '20 ft', '40 ft'),
    rw('Lift on / lift off empty', 'per gerakan', 180000, 260000) + rw('Lift on / lift off full', 'per gerakan', 220000, 320000) + rw('Penumpukan ulang (shifting)', 'per gerakan', 150000, 220000));
  const depoC = sec('C', 'Stripping / Stuffing', 'Bongkar dan muat kontainer') + ktd([280, 203, 203], hd('Layanan', '20 ft', '40 ft'),
    rw('Stripping manual', 'per kontainer', 650000, 950000) + rw('Stuffing manual', 'per kontainer', 650000, 950000) + rw('Stripping / stuffing forklift', 'per kontainer, termasuk forklift 2,5 ton', 850000, 1200000));
  const depoB = sec('D', 'Trucking REPO', 'Pemindahan kontainer dari dan ke depo') + ktd([280, 203, 203], hd('Rute', '20 ft', '40 ft'),
    rw('Depo → Tanjung Priok', 'per trip', 750000, 950000) + rw('Depo → Cakung', 'per trip', 900000, 1150000) + rw('Depo → Cikarang', 'per trip', 1450000, 1800000));
  const depoSK = SK + Q2.sk(['Tarif belum termasuk PPN dan pajak lain yang timbul; dikenakan sesuai ketentuan yang berlaku.', 'Perubahan harga dapat terjadi apabila terdapat perubahan tarif vendor, BBM, atau kebijakan pemerintah.', 'Alamat depo: Jl. Raya Sulawesi No. 01, Tj. Priok, Jakarta. Lokasi strategis dekat Pelabuhan Tanjung Priok dan dipantau CCTV 24 jam.', 'Gate depo (akses keluar masuk kontainer) buka 24 jam, 24/7. Kegiatan stripping / stuffing mengikuti jam operasional pada butir berikut.', 'Jam operasional stripping / stuffing: Senin - Jumat 08:00 - 17:00 (one shift), Sabtu 08:00 - 12:00.', 'Overtime charge per shift: Rp 3.500.000 (termasuk forklift 2,5 ton).', 'Forklift di atas 2,5 ton: charge dikonfirmasi terlebih dahulu sebelum kegiatan karena dikenakan oleh pihak ketiga.', 'Segala kerusakan atau kehilangan kontainer selama masa penyimpanan menjadi tanggung jawab PT Indo Sukses Logistik.', bank, 'Keterlambatan pembayaran dikenakan denda 2% per bulan dari nilai invoice.']);
  Q2.daftar({ id: 'depo', grup: 'lini', nama: 'Depo Container', ket: 'Storage, handling, stripping/stuffing, REPO', status: 'tetap', catatan: 'Gaya kartu ringan sudah dipakai; dirapikan: judul bagian A sampai D memakai .q2-sec (bukan caption) dan satuan seragam.',
    halaman: Q2.halaman([buka('tarif layanan depo container (storage, handling, stripping/stuffing, dan trucking REPO)') + depoA + depoC, depoB + depoSK + tutupDepo + Q2.ttd()], { perihal: 'Penawaran Tarif Depo Container' }) });

  /* 2. CUSTOMS CLEARANCE */
  const ccW = [366, 160, 160];
  const mn = (t, s) => `<b>${t}</b><small class="isl-sat">${s}</small>`;
  const mc = (v, k) => `<td class="r ${k}">${r(v)}</td>`;
  const mx1 = (n, s, v) => `<tr><td>${mn(n, s)}</td><td class="r" colspan="4">${r(v)}</td></tr>`;
  const ik = { laut: '<path d="M3 17l2 3h14l2-3-9-3-9 3z"/><path d="M12 14V4l5 5"/>', udara: '<path d="M2 16l20-6-3-3-8 3-5-3-2 2 4 3-3 2z"/>' };
  const bd = (k, t, s, c) => `<tr class="bd ${c}"><td colspan="5"><span class="bi"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ik[k]}</svg></span><b>${t}</b><small>${s}</small></td></tr>`;
  const mx2 = (n, s, g, m) => `<tr><td>${mn(n, s)}</td><td class="r hj" colspan="2">${r(g)}</td><td class="r mr" colspan="2">${r(m)}</td></tr>`;
  const mxg = (n, s, g, m) => `<tr><td>${mn(n, s)}</td><td class="r hj" colspan="2">${r(g)}</td><td class="r mr" colspan="2">${r(m)}</td></tr>`;
  const ccHead = '<thead><tr class="gj"><th class="pt"><div class="o3"><span class="ch k"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l2 3h14l2-3-9-3-9 3z"/><path d="M12 14V4l5 5"/></svg>Tj. Priok</span><span class="ch u"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 16l20-6-3-3-8 3-5-3-2 2 4 3-3 2z"/></svg>CGK</span></div></th><th class="hj" colspan="2">Green line</th><th class="mr" colspan="2">Red line</th></tr></thead>';
  const ccT = body => '<table class="q2-mx">' + ccHead + '<tbody>' + body + '</tbody></table>';
  ik.pib = '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>'; ik.dok = '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>';
  const ccA = ccT(
    bd('laut', 'Tarif laut FCL', 'per kontainer', 'b1') + '<tr class="uk"><th>Layanan</th><th>20 ft</th><th>40 ft</th><th>20 ft</th><th>40 ft</th></tr>'
    + `<tr><td>${mn('Customs clearance', 'per kontainer pertama')}</td>${mc(300000, 'hj')}${mc(350000, 'hj')}${mc(800000, 'mr')}${mc(1000000, 'mr')}</tr>`
    + `<tr><td>${mn('Tambahan kontainer', 'per kontainer berikutnya')}</td>${mc(100000, 'hj')}${mc(150000, 'hj')}${mc(600000, 'mr')}${mc(800000, 'mr')}</tr>`
    + bd('laut', 'Tarif laut LCL', 'per ton atau CBM, mana yang lebih tinggi', 'b2')
    + mxg('LCL handling', 'minimum 1 ton / CBM (mana lebih tinggi)', 800000, 1100000) + mxg('Tambahan LCL', 'per ton / CBM kelebihan', 500000, 700000)
    + bd('udara', 'Tarif udara', 'handling utama + tambahan per kg', 'b3')
    + mx2('Airport handling', '50 kg pertama', 800000, 1200000) + mx2('Tambahan handling', 'per kg setelah 50 kg', 8000, 12000)
    + bd('pib', 'Kepabeanan PIB / PEB', 'satu tarif, tidak per jalur', 'b4')
    + mx1('PIB / PEB', 'kurang dari 15 item', 250000) + mx1('Tambahan item', 'per item di atas 15 item', 5000));
  const ccB = ('<table class="q2-mx"><tbody>' + 
    bd('dok', 'Dokumen &amp; layanan lain', 'satu harga, tidak per jalur', 'b5')
    + mx1('COO elektronik', 'per dokumen', 250000) + mx1('Karantina', 'per dokumen', 800000) + mx1('Fee administrasi', 'per dokumen', 100000) + '</tbody></table>');
  const ccSK = SK + Q2.sk(['Tarif belum termasuk PPN, bea masuk, pajak impor, dan biaya lain yang ditetapkan instansi pemerintah.', 'Dokumen lengkap (BL, invoice, packing list) wajib diterima paling lambat 1 hari kerja sebelum kapal tiba.', 'Jalur pemeriksaan ditentukan oleh Bea dan Cukai; tarif menyesuaikan jalur yang ditetapkan.', 'Biaya tambahan di luar penawaran akan dikonfirmasi terlebih dahulu.', 'Perubahan harga dapat terjadi apabila terdapat perubahan tarif vendor atau kebijakan pemerintah.', 'Kerugian akibat ketidaksesuaian data dokumen dari customer menjadi tanggung jawab customer.', bank, 'Keterlambatan pembayaran dikenakan denda 2% per bulan dari nilai invoice.']);
  Q2.daftar({ id: 'cc', grup: 'lini', nama: 'Customs Clearance', ket: 'Green/Red line, airport, PIB/PEB', status: 'tetap', catatan: 'Tabel harga opsi A (matriks jalur, 14 Des; sel Port Tanjung Priok di pojok, LCL pita sendiri): Green/Red berdampingan, 20/40 ft sejajar; Airport handling ikut di matriks (harga hijau/merah contoh); PIB/PEB ikut matriks, satu tarif tanpa Green/Red (14 Des); COO, Karantina, Fee admin pita satu harga. Kop, badan, S&K tidak berubah.',
    halaman: Q2.halaman([buka('tarif customs clearance (Port Tanjung Priok)') + ccA, ccB + ccSK + tutup + Q2.ttd()], { perihal: 'Penawaran Tarif Customs Clearance' }) });

  /* 3. TRUCKING TRAILER */
  const trW = [326, 180, 180];
  const bt = (tgt, w, n) => `<div class="ln"><span class="q2-l q2-l--${w}">${n}</span>${r(tgt)}</div>`;
  const tr = (n, s, a, b) => `<tr><td>${nm(n, s)}</td><td class="r">${a}</td><td class="r">${b}</td></tr>`;
  const trA = sec('A', 'Import dan Export', 'Tarif per trip') + '<div class="q2-pita q2-pita--oranye">Pick up Tanjung Priok, Jakarta</div>' + kt(trW, hd('Lokasi gudang', '20 ft', '40 ft'),
    tr('Cakung, Jakarta Timur', 'Head Tronton', r(1350000), r(1700000))
    + tr('Cikarang, Bekasi', 'Head Tronton', r(1900000), r(2350000))
    + tr('Karawang', 'Head Tronton', r(2400000), r(2900000))
    + tr('Cibitung, Bekasi', 'Head Tronton', bt(1850000, 'oranye', 'Flatbed') + bt(2250000, 'hijau', 'Lowbed'), bt(2300000, 'oranye', 'Flatbed') + bt(2700000, 'hijau', 'Lowbed'))
    + tr('Cileungsi, Bogor', 'Head Tronton', r(2100000), r(2600000)));
  const trR = sec('B', 'REPO', 'Pemindahan kontainer antar depo atau pelabuhan') + kt(trW, hd('Rute', '20 ft', '40 ft'),
    tr('Depo Marunda → Tanjung Priok', 'Head Tronton', r(750000), r(950000)) + tr('Depo Cakung → Tanjung Priok', 'Head Tronton', r(900000), r(1150000)) + tr('Tanjung Priok → Depo Cikarang', 'Head Tronton', r(1450000), r(1800000)));
  const trB = sec('C', 'Domestik', 'Pengiriman antar kota') + kt(trW, hd('Rute', '20 ft', '40 ft'),
    tr('Jakarta → Surabaya', 'Head Tronton, include solar dan tol', r(9500000), r(11500000)) + tr('Jakarta → Semarang', 'Head Tronton, include solar dan tol', r(6800000), r(8300000)) + tr('Jakarta → Medan', 'via Tol Trans Sumatera, include solar dan tol', r(14500000), r(17500000)));
  const trSK = SK + Q2.sk(['Harga belum termasuk pajak, asuransi kargo, TKBM, handling pelabuhan, dan pemilihan container empty.', 'Order armada paling lambat H-1 sebelum jadwal pengiriman.', 'Biaya tunggu bongkar ditagih per kasus, setelah dikonfirmasi terlebih dahulu.', 'Biaya inap: 50% untuk 24 jam pertama, lalu 100% untuk setiap 24 jam berikutnya.', 'Pembatalan order pada hari pelaksanaan (hari H) dikenakan biaya sebesar 100% dari tarif bila armada sudah tiba di lokasi, atau 50% dari tarif bila armada masih di depo atau dalam perjalanan. Apabila pembatalan atau gagal muat disebabkan oleh pemilik barang, biaya sebesar 100% dari tarif dibebankan kepada pemilik barang.', 'Kerusakan dan keamanan barang selama perjalanan menjadi tanggung jawab PT Indo Sukses Logistik.', 'Harga dapat berubah jika ada perubahan tarif vendor, BBM, atau kebijakan pemerintah.', 'Invoice pihak ketiga/reimbursement wajib dibayar paling lambat 7 hari kerja sejak dokumen diterima lengkap. Keterlambatan pembayaran dikenakan denda maksimal 2% per bulan dari nilai outstanding invoice.', 'Termin pembayaran: jasa pengiriman 14 hari kerja setelah invoice diterima; pihak ketiga/reimbursement 7 hari kerja (tidak termasuk Sabtu, Minggu, dan libur nasional).', 'Pembayaran via transfer ke Bank Mandiri, No. Rekening 120.00.1117384.1 a.n. PT Indo Sukses Logistik.']);
  /* Tabel Trailer: rute berpita (opsi C, dipilih pemilik 14 Des) */
  const ic = (d, w = 13) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  ik.truk = '<path d="M1 6h13v10H1z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>';
  ik.head = '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M2 17V8.5A1.5 1.5 0 0 1 3.5 7H10l4.5 5.5V17ZM5 9v3h6.5L9.2 9Z"/><rect fill="currentColor" stroke="none" x="3.2" y="3" width="1.8" height="4.2"/><rect fill="currentColor" stroke="none" x="15.5" y="13" width="6.5" height="3" rx=".6"/><circle fill="currentColor" stroke="none" cx="6.5" cy="18" r="2.2"/><circle fill="currentColor" stroke="none" cx="17.5" cy="18" r="2.2"/>';
  ik.trailer = '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M3.5 5h17A1.5 1.5 0 0 1 22 6.5v9a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 15.5v-9A1.5 1.5 0 0 1 3.5 5ZM5.4 7.2v7.6h1.2V7.2ZM9.4 7.2v7.6h1.2V7.2ZM13.4 7.2v7.6h1.2V7.2ZM17.4 7.2v7.6h1.2V7.2Z"/><circle fill="currentColor" stroke="none" cx="7" cy="19.5" r="1.6"/><circle fill="currentColor" stroke="none" cx="17" cy="19.5" r="1.6"/>';
  ik.rute = '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h8a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h8"/>';
  ik.peta = '<path d="M1 6l7-3 8 3 7-3v15l-7 3-8-3-7 3z"/><path d="M8 3v15M16 6v15"/>';
  ik.pin = '<path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="10" r="2.6"/>';
  const ARW = '<svg class="pn" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
  const bdt = (k, t, s, c) => `<tr class="bd ${c}"><td colspan="3"><span class="bi">${ic(ik[k])}</span><b>${t}</b><small>${s}</small></td></tr>`;
  const tC = body => `<table class="q2-mx tq tc"><colgroup><col style="width:426px"><col style="width:130px"><col style="width:130px"></colgroup><thead><tr class="gj"><th class="pt">Rute<small>asal → tujuan, jenis armada</small></th><th class="c20">20 ft</th><th class="c40">40 ft</th></tr></thead><tbody>${body}</tbody></table>`;

  /* Head dan sasis dipilih user: default PDF tanpa head dan sasis Skeleton tanpa emblem; sasis berat (Flatbed/Lowbed/Dolly) beremblem; head tampil bila dipilih (opsi A, 14 Des) */
  ik.flat = '<path d="M2 14h20M5 14v3M19 14v3"/><circle cx="7" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/>';
  ik.low = '<path d="M2 15h7l1-3h12M5 15v2"/><circle cx="7" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/>';
  ik.dolly = '<circle cx="7" cy="16" r="3"/><circle cx="17" cy="16" r="3"/><path d="M10 16h4M7 13V8h10v5"/>';
  const EM = { Flatbed: ['oranye', 'flat'], Lowbed: ['oranye', 'low'], Dolly: ['oranye', 'dolly'] };
  const em = n => `<span class="q2-l q2-l--${EM[n][0]} q2-em">${n}</span>`;
  const hdc = (st, h, ket) => (st && h === 'Tronton' ? `<span class="q2-hd">Head ${h}</span>` : '') + (ket || '');
  const subk = (st, h, ket) => { const t = hdc(st, h, ket && st && h === 'Tronton' ? ' · ' + ket : ket); return t ? `<small class="isl-sat">${t}</small>` : ''; };
  let zi = 0;
  let SS = false; // sasis berat dipilih: semua tabel tarif mendapat kolom Sasis
  const ssC = (e, rs = 1) => SS ? `<td class="dp-ss"${rs > 1 ? ' rowspan="2"' : ''}>${e ? em(e) : '<span class="dp-sk">Skeleton</span>'}</td>` : '';
  const ssH = () => SS ? '<th>Sasis</th>' : '', cgT = () => SS ? cg(34, 312, 100, 114, 114) : cg(34, 412, 114, 114);
  const rA = (o, d, s, a, b, e) => { const n = zi++; return `<tr class="${n % 2 ? 'dp-z' : ''}"><td class="dp-nm"><span class="dp-no">${n + 1}</span></td><td class="dp-tj"><div class="dp-rt"><b class="dp-o">${o}</b><span class="dp-pn" aria-hidden="true"></span><b class="dp-d">${d}</b>${e && !SS ? em(e) : ''}</div>${s}</td>${ssC(e)}<td class="r dp-a">${r(a)}</td><td class="r dp-b">${r(b)}</td></tr>`; };
  const tD = (judul, ket, rows) => `<div class="q2-pita q2-pita--oranye dp-pita">${judul} <small>${ket}</small></div><table class="isl-t isl-kartu dp-p dp-n2 dp-oB${SS ? ' dp-ss-on' : ''}">${cgT()}<thead><tr><th class="dp-nh">No</th><th>Rute</th>${ssH()}<th class="r">20 FT</th><th class="r">40 FT</th></tr></thead><tbody>${rows}</tbody></table>`;
  const trailer = (st, ss, blok = 'ABC') => {
    SS = !!(ss.flat || ss.low || ss.dolly); zi = 0; const x = (n, h, a, b, e) => rA('Tj. Priok', n, subk(st, h), a, b, e);
    const A = [x('Cakung, Jakarta Timur', 'Engkel', 1350000, 1700000), x('Cikarang, Bekasi', 'Engkel', 1900000, 2350000), x('Karawang', 'Tronton', 2400000, 2900000)]
      .concat([x('Cibitung, Bekasi', 'Tronton', 1600000, 2000000)], ss.flat ? [x('Cibitung, Bekasi', 'Tronton', 1850000, 2300000, 'Flatbed')] : [], ss.low ? [x('Cibitung, Bekasi', 'Tronton', 2250000, 2700000, 'Lowbed')] : [], ss.dolly ? [x('Cibitung, Bekasi', 'Tronton', 2050000, 2500000, 'Dolly')] : [])
      .concat([x('Cileungsi, Bogor', 'Tronton', 2100000, 2600000)]).join('');
    const PB = [['Depo Marunda', 'Tanjung Priok', 750000, 950000], ['Depo Cakung', 'Tanjung Priok', 900000, 1150000], ['Tanjung Priok', 'Depo Cikarang', 1450000, 1800000]];
    zi = 0; const B = PB.map(p => rA(p[0], p[1], subk(st, 'Tronton'), p[2], p[3])).join('');
    zi = 0; const PC = [['Jakarta', 'Surabaya', 'include solar dan tol', 9500000, 11500000], ['Jakarta', 'Semarang', 'include solar dan tol', 6800000, 8300000], ['Jakarta', 'Medan', 'via Tol Trans Sumatera, include solar dan tol', 14500000, 17500000]];
    const OP = 'C'; // opsi C dipilih pemilik (19 Des 2026): rute satu baris, chip titik
    const J = (a, b, c) => ({ a, t: b, n: c });
    // rute: [titik[], harga20, harga40, catatan[], ruas[[harga20,harga40],...]]
    const RC = [[['Jakarta', 'Surabaya'], 9500000, 11500000, ['include solar dan tol'], null], [['Jakarta', 'Medan'], 14500000, 17500000, ['via Tol Trans Sumatera, include solar dan tol'], null],
      [['Jakarta', 'Semarang', 'Surabaya', 'Malang'], 11900000, 14500000, ['include solar dan tol'], [[6800000, 8300000], [3200000, 3900000], [1900000, 2300000]]],
      [['Jakarta', 'Cirebon', 'Semarang'], 7000000, 8500000, ['include solar dan tol'], [[3600000, 4400000], [3400000, 4100000]]]];
    const fl = t => `<div class="dp-fl"><div class="dp-m">${t[0]}<em>asal</em></div>${t.slice(1).map(x => `<div>${x}</div>`).join('')}</div>`;
    const pr = (v, k, rs = 1) => `<td class="r dp-${k}"${rs > 1 ? ' rowspan="2"' : ''}>${r(v)}</td>`;
    const cn = c => `<tr class="dp-cs@Z"><td>${c.map(k => `<span class="dp-cn"><i>i</i>${k}</span>`).join('')}</td></tr>`;
    let no = 0;
    const C = RC.map((x, i) => { const [t, h1, h2, c, rs] = x, mj = t.length > 2, z = i % 2 ? ' dp-z' : '', sp = rs && OP === 'B', rowsp = 1 + (c.length && !sp ? 1 : 0) + (sp ? rs.length : 0);
      let rute = mj ? (OP === 'A' ? fl(t) : OP === 'B' ? `<div class="dp-rt"><b class="dp-o">${t.join(' &rarr; ')}</b></div><span class="dp-bj">Multi drop &middot; ${t.length} titik</span>` : `<div class="dc-ch">${t.map(p => `<span class="cp">${p}</span>`).join('<i class="dc-s">&rsaquo;</i>')}</div><span class="dp-bj">Multi drop &middot; ${t.length} titik</span>`)
        : `<div class="dp-rt"><b class="dp-o">${t[0]}</b><span class="dp-pn" aria-hidden="true"></span><b class="dp-d">${t[1]}</b></div>`;
      const ct = c.length && !sp ? ' dp-ct' : '';
      if (sp) rute += `<span class="dp-cn" style="margin-left:8px"><i>i</i>${c.join(', ')}</span>`;
      let h = `<tr class="${mj && OP === 'A' ? 'dp-md' : ''}${ct}${z}"><td class="dp-nm" rowspan="${rowsp}"><span class="dp-no">${++no}</span></td><td class="dp-tj">${rute}</td>${ssC('', ct ? 2 : 1)}${pr(h1, 'a', ct ? 2 : 1)}${pr(h2, 'b', ct ? 2 : 1)}</tr>`;
      if (sp) h += rs.map((q, j) => `<tr class="dp-rs${z}"><td class="dp-tj"><span class="dp-ru">Ruas ${j + 1}</span> ${t[j]} &rarr; ${t[j + 1]}</td>${pr(q[0], 'a')}${pr(q[1], 'b')}</tr>`).join('');
      return h + (c.length && !sp ? cn(c).replace('@Z', z) : ''); }).join('');
    const CT = `<div class="q2-pita q2-pita--oranye dp-pita">Domestik <small>antar kota${OP === 'A' ? ', multi drop berupa alur titik' : OP === 'B' ? ', harga per ruas' : ', rute satu baris'}</small></div><table class="isl-t isl-kartu dp-p dp-n2 dp-oB${SS ? ' dp-ss-on' : ''}">${cgT()}<thead><tr><th class="dp-nh">No</th><th>Rute</th>${ssH()}<th class="r">20 FT</th><th class="r">40 FT</th></tr></thead><tbody>${C}</tbody></table>${OP === 'B' ? '<div class="dp-fn">Harga rute multi drop = jumlah harga tiap ruas. Titik drop di luar paket: Rp 150.000 per titik tambahan.</div>' : '<div class="dp-fn">Titik drop di luar paket: Rp 150.000 per titik tambahan.</div>'}`;
    const NB = { A: 'Import dan Export', B: 'REPO', C: 'Domestik' }, ls = [...blok].map(k => NB[k]);
    const lay = ls.length > 1 ? ls.slice(0, -1).join(', ') + ', dan ' + ls[ls.length - 1] : ls[0];
    const tA = blok.includes('A') ? tD('A &nbsp;Import dan Export', 'per trip', A) : '', tB = blok.includes('B') ? tD('B &nbsp;REPO', 'antar depo atau pelabuhan', B) : '', tCc = blok.includes('C') ? CT : '';
    const p1 = tA + tB, p2 = tCc;
    const b1 = buka('tarif trucking trailer per trip untuk layanan ' + lay) + p1;
    return [b1, p2 + trSK + tutup + Q2.ttd()];
  };
  Q2.daftar({ id: 'trailer', grup: 'lini', nama: 'Trucking Trailer', ket: 'Satu template; head dan sasis dipilih di form', status: 'diseragamkan',
    catatan: 'Satu template. Di form pembuatan quotation user memilih: pilih head: Engkel (default, tidak ditampilkan) atau Tronton (label "Head Tronton" tampil), dan sasis (Skeleton = default, tidak ada di pilihan; Flatbed/Lowbed/Dolly beremblem, dipilih satu per satu). Pilih di bilah bawah judul untuk melihat hasilnya (khusus prototipe). Paragraf pembuka mengikuti blok tarif yang terbit.',
    opsi: [{ k: 'head', label: 'Head', tog: 'Tronton (tampil)' }, { k: 'flat', label: 'Sasis berat', tog: 'Flatbed' }, { k: 'low', tog: 'Lowbed' }, { k: 'dolly', tog: 'Dolly' }],
    buat: o => Q2.halaman(trailer(+o.head, { flat: +o.flat, low: +o.low, dolly: +o.dolly }), { perihal: 'Penawaran Tarif Trucking Trailer' }), halaman: Q2.halaman(trailer(0, {}), { perihal: 'Penawaran Tarif Trucking Trailer' }) });

  /* 4. TRUCKING DISTRIBUSI */
  const tutup2 = '<p class="isl-p">Penawaran ini berlaku sampai dengan <b>12 Januari 2027</b>. Demikian penawaran ini kami sampaikan. Besar harapan kami dapat bekerja sama dengan Bapak. Apabila ada hal yang perlu didiskusikan, silakan menghubungi kami. Atas perhatian dan kepercayaannya, kami ucapkan terima kasih.</p>'; // sama dengan penawaran lini lain
  const sv = x => x === 'Express' ? '<b class="dp-ex">Express</b>' : ''; // hanya Express yang tampil (Reguler = default), teks polos
  const NU = { cde: 'CDE', cdeL: 'CDE Long', cdd: 'CDD', cddL: 'CDD Long', fuso: 'FUSO', tr: 'TRONTON' };
  const flow = (a, t) => `<div class="dp-fl"><div class="dp-m">${a}<em>asal</em></div>${t.map(x => `<div>${x}</div>`).join('')}</div>`;
  // rute: [asal, tujuan (teks | daftar multi drop), layanan, harga {cde,cdeL,cdd,cddL,fuso,tr}, catatan[]]; kolom Long hanya bila ada di cols
  const dpTab = (rows, cols, w, satuAsal, off = 0) => {
    const ls = cols.length <= 3 && rows.some(x => x[2] === 'Express'), hg = cols.length <= 2 ? 140 : cols.length === 3 ? 112 : Math.floor((674 - 34 - 190) / cols.length); w = ls ? [34, 674 - 34 - 76 - hg * cols.length, 76, ...cols.map(() => hg)] : [34, 674 - 34 - hg * cols.length, ...cols.map(() => hg)];
    const lg = k => /L$/.test(k) ? ' dp-lg' : '', n = cols.length + 1 + (ls ? 1 : 0);
    const th = (ls ? ['No', 'Rute', 'Layanan'] : ['No', 'Rute']).map(x => `<th class="${x === 'No' ? 'dp-nh' : ''}">${x}</th>`).join('') + cols.map(k => `<th class="r${lg(k)}">${NU[k].toUpperCase().replace('CDE LONG', 'CDE LONG')}</th>`).join('');
    const extra = rows.filter(x => x[4].length).length;
    const body = rows.map((x, i) => {
      const [a, t, sl, h, c] = x, multi = Array.isArray(t);
      const tj = (multi ? flow(a, t) : `<div class="dp-rt"><b class="dp-o">${a}</b><span class="dp-pn" aria-hidden="true"></span><b class="dp-d">${t}</b></div>`) + (ls || !sv(sl) ? '' : `<div class="dp-lay">${sv(sl)}</div>`);
      const rsx = c.length ? ' rowspan="2"' : '';
      const hs = cols.map(k => h[k] ? `<td class="r${lg(k)}"${rsx}>${r(h[k])}</td>` : `<td class="r${lg(k)} dp-ko"${rsx}>&mdash;</td>`).join('');
      const z = i % 2 ? ' dp-z' : '';
      const sub = c.length ? `<tr class="dp-cs${z}"><td>${c.map(k => `<span class="dp-cn"><i>i</i>${k}</span>`).join('')}</td></tr>` : '';
      return `<tr class="${multi ? 'dp-md' : ''}${c.length ? ' dp-ct' : ''}${z}"><td class="dp-nm" rowspan="${c.length ? 2 : 1}"><span class="dp-no">${off + i + 1}</span></td><td class="dp-tj">${tj}</td>${ls ? `<td class="dp-sv"${rsx}>${sv(sl)}</td>` : ''}${hs}</tr>${sub}`;
    }).join('');
    return `<table class="isl-t isl-kartu dp-p dp-n${cols.length} dp-oB">${cg(...w)}<thead><tr>${th}</tr></thead><tbody>${body}</tbody></table>`;
  };
  const dInfo = (t, bx) => `<div class="q2-info dp-info"><span>Jenis box <b>${bx}</b></span><span>Satuan <b>per ritase</b></span></div>`;
  const P = (cde, cdeL, cdd, cddL, fuso, tr) => ({ cde, cdeL, cdd, cddL, fuso, tr });
  const D1 = [
    ['Marunda', 'Bekasi', 'Reguler', P(650000, 750000, 850000, 0, 1300000, 1900000), ['Include biaya helper']],
    ['Marunda', 'Tangerang', 'Reguler', P(700000, 805000, 900000, 0, 1400000, 2000000), []],
    ['Marunda', 'Bogor', 'Express', P(950000, 0, 1250000, 0, 1900000, 2700000), ['Include TKBM', 'Free waiting time 2 jam']],
    ['Marunda', 'Bandung', 'Reguler', P(1450000, 1665000, 1850000, 0, 2900000, 4100000), ['Termasuk tol']]];
  const D2 = [
    ['Bekasi', 'Cikarang', 'Reguler', P(600000, 690000, 800000, 0, 1200000, 1750000), ['Include biaya helper']],
    ['Cibitung', ['Tangerang', 'Serpong', 'BSD'], 'Reguler', P(1250000, 1440000, 1650000, 1900000, 2600000, 3700000), ['Termasuk tol', 'Free waiting time 2 jam']],
    ['Bandung', 'Bogor', 'Express', P(1250000, 0, 1650000, 0, 2600000, 3700000), []],
    ['Marunda', ['Bekasi', 'Cikarang', 'Karawang', 'Cibitung'], 'Reguler', P(1650000, 1900000, 2150000, 2470000, 3400000, 4800000), ['Include TKBM']],
    ['Karawang', 'Jakarta Timur', 'Reguler', P(700000, 0, 900000, 0, 1400000, 2000000), []]];
  const dist1 = '<div class="q2-pita q2-pita--oranye dp-pita">Satu asal, banyak tujuan <small>Pick up Jakarta (Gudang Marunda)</small></div>' + dInfo('CDE, CDE Long, CDD, FUSO, TRONTON', 'Box, Lossbak, Bak')
    + dpTab(D1, ['cde', 'cdeL', 'cdd', 'fuso', 'tr'], [226, 92, 92, 92, 92, 92], true);
  const K2 = ['cde', 'cdeL', 'cdd', 'cddL', 'fuso', 'tr'], W2 = [198, 81, 81, 81, 81, 81, 81];
  const dist2 = '<div class="q2-pita q2-pita--oranye dp-pita">Rute berpasangan <small>5 pasang, 2 di antaranya multi drop</small></div>' + dInfo('CDE, CDE Long, CDD, CDD Long, FUSO, TRONTON', 'Box, Bak, Triway')
    + dpTab(D2.slice(0, 2), K2, W2, false);
  const dist2b = dpTab(D2.slice(2), K2, W2, false, 2)
    + '<div class="dp-fn">Titik drop di luar paket: Rp 150.000 per titik tambahan.</div>';
  const distSK = ['Harga per unit per ritase (FOT), belum termasuk pajak, asuransi, dan TKBM.', 'Pemilik barang wajib mengasuransikan barangnya sebelum pengiriman. Bila asuransi melalui kami (termasuk dalam harga), customer wajib menyerahkan dokumen nilai barang; premi sesuai perusahaan asuransi atau pihak ketiga.', 'Informasi order paling lambat H-1 sebelum jadwal pengiriman.', 'Pembatalan di hari H: Rp 500.000 (CDE, CDD, Blind Van) atau Rp 1.500.000 (Fuso, Tronton).', 'Multi drop dihitung mulai titik kedua: Rp 150.000 per titik.', 'Biaya inap Rp 1.000.000 (kecil) atau Rp 1.500.000 (besar) per 24 jam, dihitung sejak mulai aktivitas gudang pukul 08.00-17.00; kedatangan di luar jam itu belum dihitung.', 'Waktu tunggu bongkar lebih dari 12 jam namun kurang dari 24 jam dikenakan biaya minimum Rp 700.000 (kecil) atau Rp 1.000.000 (besar).', 'Kerusakan dan keamanan barang selama pengiriman menjadi tanggung jawab PT Indo Sukses Logistik.', 'Harga dapat berubah bila tarif vendor, BBM, atau kebijakan pemerintah berubah.', 'Pembayaran: TOP 30 hari setelah invoice diterima. Keterlambatan melewati TOP dikenai denda maksimal 2% per bulan dari nilai invoice.', 'Transfer ke Bank Mandiri 120-001117384-1 a.n. PT Indo Sukses Logistik.'];
  Q2.daftar({ id: 'distribusi', grup: 'lini', nama: 'Trucking Distribusi', ket: 'Tarif per ritase CDE/CDD/FUSO/TRONTON; satu asal banyak tujuan dan rute berpasangan (multi drop)', status: 'diseragamkan', catatan: 'Dua blok dalam satu dokumen: (1) Satu asal, banyak tujuan; (2) Rute berpasangan: tabel datar Rute (Asal → Tujuan satu kolom) | harga unit (kolom CDE Long/CDD Long hanya di blok yang memakainya; Reguler/Express lencana di bawah tujuan; catatan per rute sebagai sub-baris), rute multi drop menampilkan alur vertikal titik drop dengan satu harga paket per rute; titik di luar paket Rp 150.000 per titik.',
    halaman: Q2.halaman([buka('tarif trucking distribusi per ritase') + dist1 + dist2, dist2b + SK + Q2.sk(distSK) + tutup2 + Q2.ttd()], { perihal: 'Penawaran Tarif Trucking Distribusi' }) });
}
