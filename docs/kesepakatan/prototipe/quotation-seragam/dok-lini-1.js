{
  const r = Q2.rp;
  const buka = t => `<p class="isl-p">Dengan hormat,<br>Terima kasih atas kepercayaan Bapak/Ibu kepada PT Indo Sukses Logistik. Menindaklanjuti permintaan penawaran Anda, bersama ini kami sampaikan ${t} sebagai berikut:</p>`;
  const tutup = '<p class="isl-p">Penawaran ini berlaku sampai dengan <b>12 Januari 2027</b>. Demikian penawaran ini kami sampaikan. Besar harapan kami dapat bekerja sama dengan Bapak/Ibu. Apabila ada hal yang perlu didiskusikan, silakan menghubungi kami. Atas perhatian dan kepercayaannya, kami ucapkan terima kasih.</p>';
  const SK = '<div class="isl-h4">Syarat dan Ketentuan</div>';
  const bank = 'Ketentuan pembayaran: biaya layanan dibayarkan 30 hari setelah invoice dan bukti kegiatan diterima. Pembayaran hanya melalui transfer ke Bank Mandiri, No. Rek. 120-001117384-1, a.n PT Indo Sukses Logistik.';
  const sec = (h, b, k, m) => `<div class="q2-sec"><i>${h}</i><b>${b}</b>${k ? `<small>${k}</small>` : ''}${m ? `<span>${m}</span>` : ''}</div>`;
  const sat = s => `<small class="isl-sat">${s}</small>`;
  const nm = (n, s) => `<b>${n}</b>${s ? sat(s) : ''}`;
  const cg = (...w) => `<colgroup>${w.map(x => `<col style="width:${x}px">`).join('')}</colgroup>`;
  const hd = (...c) => `<thead><tr>${c.map((x, i) => `<th${i ? ' class="r"' : ''}>${x}</th>`).join('')}</tr></thead>`;
  const rw = (n, s, ...v) => `<tr><td>${nm(n, s)}</td>${v.map(x => `<td class="r">${r(x)}</td>`).join('')}</tr>`;
  const rw1 = (n, s, x) => `<tr><td>${nm(n, s)}</td><td class="r" colspan="2">${r(x)}</td></tr>`;
  const kt = (w, h, body) => `<table class="isl-t isl-kartu">${cg(...w)}${h}<tbody>${body}</tbody></table>`;

  /* 1. DEPO */
  const depoA = sec('A', 'Storage', 'Penyimpanan kontainer') + kt([366, 160, 160], hd('Layanan', '20 ft', '40 ft'),
    rw('Storage empty', 'per kontainer per hari, 5 hari pertama gratis', 12000, 18000) + rw('Storage full', 'per kontainer per hari', 25000, 40000) + rw('Storage DG', 'per kontainer per hari, barang berbahaya', 45000, 70000))
    + sec('B', 'Handling', 'Lift on dan lift off') + kt([366, 160, 160], hd('Layanan', '20 ft', '40 ft'),
    rw('Lift on / lift off empty', 'per gerakan', 180000, 260000) + rw('Lift on / lift off full', 'per gerakan', 220000, 320000) + rw('Penumpukan ulang (shifting)', 'per gerakan', 150000, 220000));
  const depoC = sec('C', 'Stripping / Stuffing', 'Bongkar dan muat kontainer') + kt([366, 160, 160], hd('Layanan', '20 ft', '40 ft'),
    rw('Stripping manual', 'per kontainer', 650000, 950000) + rw('Stuffing manual', 'per kontainer', 650000, 950000) + rw('Stripping / stuffing forklift', 'per kontainer, termasuk forklift 2,5 ton', 850000, 1200000));
  const depoB = sec('D', 'Trucking REPO', 'Pemindahan kontainer dari dan ke depo') + kt([366, 160, 160], hd('Rute', '20 ft', '40 ft'),
    rw('Depo → Tanjung Priok', 'per trip', 750000, 950000) + rw('Depo → Cakung', 'per trip', 900000, 1150000) + rw('Depo → Cikarang', 'per trip', 1450000, 1800000));
  const depoSK = SK + Q2.sk(['Operasional depo 24 jam.', 'Tarif belum termasuk PPN; PPN dikenakan sesuai ketentuan yang berlaku.', 'Jam operasional stripping / stuffing: Senin - Jumat 08:00 - 17:00 (one shift), Sabtu 08:00 - 12:00.', 'Overtime charge per shift: Rp 3.500.000 (termasuk forklift 2,5 ton).', 'Forklift di atas 2,5 ton: charge dikonfirmasi terlebih dahulu sebelum kegiatan karena dikenakan oleh pihak ketiga.', 'Tarif belum termasuk pajak yang timbul.', 'Perubahan harga dapat terjadi apabila terdapat perubahan tarif vendor, BBM, atau kebijakan pemerintah.', 'Segala kerusakan atau kehilangan kontainer selama masa penyimpanan menjadi tanggung jawab PT Indo Sukses Logistik.', bank, 'Keterlambatan pembayaran dikenakan denda 2% per bulan dari nilai invoice.']);
  Q2.daftar({ id: 'depo', grup: 'lini', nama: 'Depo Container', ket: 'Storage, handling, stripping/stuffing, REPO', status: 'tetap', catatan: 'Gaya kartu ringan sudah dipakai; dirapikan: judul bagian A sampai D memakai .q2-sec (bukan caption) dan satuan seragam.',
    halaman: Q2.halaman([buka('tarif layanan depo container (storage, handling, stripping/stuffing, dan trucking REPO)') + depoA + depoC, depoB + depoSK + tutup + Q2.ttd()], { perihal: 'Penawaran Tarif Depo Container' }) });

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
  const trSK = SK + Q2.sk(['Tarif di atas belum termasuk PPN dan pajak lain yang berlaku, asuransi kargo, TKBM, handling pelabuhan, dan pemilihan container empty.', 'Informasi order (permintaan armada) wajib disampaikan paling lambat H-1 sebelum jadwal pemuatan.', 'Biaya inap per 24 jam: hari pertama 50%, hari kedua 75%, hari ketiga dan seterusnya 100% dari nilai tagihan.', 'Pembatalan order secara sepihak pada hari pelaksanaan (hari H) dikenakan denda Rp 1.000.000.', 'Pembatalan muat akibat kesalahan pemilik barang, tarif dibebankan penuh kepada pemilik barang.', 'Kerusakan dan keamanan barang selama perjalanan menjadi tanggung jawab PT Indo Sukses Logistik.', 'Perubahan harga dapat terjadi apabila terdapat perubahan tarif vendor, BBM, atau kebijakan pemerintah.', bank]);
  /* Tabel Trailer: rute berpita (opsi C, dipilih pemilik 14 Des) */
  const ic = (d, w = 13) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  ik.truk = '<path d="M1 6h13v10H1z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>';
  ik.rute = '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h8a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h8"/>';
  ik.peta = '<path d="M1 6l7-3 8 3 7-3v15l-7 3-8-3-7 3z"/><path d="M8 3v15M16 6v15"/>';
  ik.pin = '<path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="10" r="2.6"/>';
  const PA = [['Cakung, Jakarta Timur', 1350000, 1700000], ['Cikarang, Bekasi', 1900000, 2350000], ['Karawang', 2400000, 2900000], ['CIB'], ['Cileungsi, Bogor', 2100000, 2600000]];
  const CIB = [['Flatbed', 'oranye', 1850000, 2300000], ['Lowbed', 'hijau', 2250000, 2700000]];
  const PB = [['Depo Marunda', 'Tanjung Priok', 750000, 950000], ['Depo Cakung', 'Tanjung Priok', 900000, 1150000], ['Tanjung Priok', 'Depo Cikarang', 1450000, 1800000]];
  const PC = [['Jakarta', 'Surabaya', 'Head Tronton, include solar dan tol', 9500000, 11500000], ['Jakarta', 'Semarang', 'Head Tronton, include solar dan tol', 6800000, 8300000], ['Jakarta', 'Medan', 'via Tol Trans Sumatera, include solar dan tol', 14500000, 17500000]];
  const ARW = '<svg class="pn" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
  const lb = (w, n) => `<span class="q2-l q2-l--${w}">${n}</span>`;
  const bdt = (k, t, s, c) => `<tr class="bd ${c}"><td colspan="3"><span class="bi">${ic(ik[k])}</span><b>${t}</b><small>${s}</small></td></tr>`;

  /* Opsi C: rute chip asal → tujuan, kolom 20 ft biru dan 40 ft oranye, zebra tipis */
  const tC = body => `<table class="q2-mx tq tc"><colgroup><col style="width:326px"><col style="width:180px"><col style="width:180px"></colgroup><thead><tr class="gj"><th class="pt">Rute<small>asal → tujuan, jenis armada</small></th><th class="c20">20 ft</th><th class="c40">40 ft</th></tr></thead><tbody>${body}</tbody></table>`;
  let zi = 0;
  const rC = (o, d, s, a, b, l) => `<tr class="rt${(zi++) % 2 ? ' z' : ''}"><td><span class="rc"><span class="cp o">${o}</span>${ARW}<span class="cp d">${d}</span>${l || ''}</span><small class="isl-sat">${s}</small></td>${mc(a, 'c20')}${mc(b, 'c40')}</tr>`;
  const sub = c => `<tr class="sb2"><td>${lb(c[1], c[0])}<small class="isl-sat">buntut</small></td>${mc(c[2], 'c20')}${mc(c[3], 'c40')}</tr>`;
  zi = 0;
  const cA = bdt('truk', 'A &nbsp;Import dan Export', 'per trip', 'b1') + PA.map(p => p[0] === 'CIB' ? `<tr class="rt${(zi++) % 2 ? ' z' : ''}"><td><span class="rc"><span class="cp o">Tj. Priok</span>${ARW}<span class="cp d">Cibitung, Bekasi</span></span><small class="isl-sat">Head Tronton</small></td><td class="r mt" colspan="2">harga per jenis buntut</td></tr>` + CIB.map(sub).join('') : rC('Tj. Priok', p[0], 'Head Tronton', p[1], p[2])).join('')
    + bdt('rute', 'B &nbsp;REPO', 'antar depo atau pelabuhan', 'b2') + PB.map(p => rC(p[0], p[1], 'Head Tronton', p[2], p[3])).join('');
  zi = 0;
  const cC = bdt('peta', 'C &nbsp;Domestik', 'antar kota', 'b3') + PC.map(p => rC(p[0], p[1], p[2], p[3], p[4])).join('');
  const optC = [buka('tarif trucking trailer per trip untuk layanan Import, Export, REPO, dan Domestik') + tC(cA), tC(cC) + trSK + tutup + Q2.ttd()];
  Q2.daftar({ id: 'trailer', grup: 'lini', nama: 'Trucking Trailer', ket: 'Import/Export, REPO, Domestik per trip', status: 'diseragamkan', catatan: 'Tabel harga opsi C (rute berpita, 14 Des): chip asal → tujuan, kolom 20 ft biru dan 40 ft oranye, zebra tipis, Flatbed/Lowbed sub-baris di Cibitung. Kop, badan, S&K tidak berubah.',
    halaman: Q2.halaman(optC, { perihal: 'Penawaran Tarif Trucking Trailer' }) });

  /* 4. TRUCKING DISTRIBUSI */
  const tutup2 = '<p class="isl-p">Penawaran ini berlaku sampai dengan <b>12 Januari 2027</b>. Demikian penawaran ini kami sampaikan; atas perhatian dan kepercayaannya, kami ucapkan terima kasih.</p>';
  const dW = [186, 100, 100, 100, 100, 100];
  const sv = x => `<span class="q2-l${x === 'Express' ? ' q2-l--biru' : ''}">${x}</span>`;
  const dr = (t, s, a, b, c, d) => `<tr><td>${nm(t)}</td><td class="r">${sv(s)}</td><td class="r">${r(a)}</td><td class="r">${r(b)}</td><td class="r">${r(c)}</td><td class="r">${r(d)}</td></tr>`;
  const dH = hd('Tujuan', 'Layanan', 'CDE', 'CDD', 'FUSO', 'TRONTON');
  const dist = '<div class="q2-info"><span>Tipe unit <b>CDE, CDD, FUSO, TRONTON</b></span><span>Satuan <b>per ritase</b></span></div>'
    + '<div class="q2-pita q2-pita--oranye">Pick up Jakarta (Gudang Marunda)</div>' + kt(dW, dH,
      dr('Bekasi', 'Reguler', 650000, 850000, 1300000, 1900000) + dr('Tangerang', 'Reguler', 700000, 900000, 1400000, 2000000) + dr('Bogor', 'Express', 950000, 1250000, 1900000, 2700000) + dr('Bandung', 'Reguler', 1450000, 1850000, 2900000, 4100000));
  const distSK = ['Tarif per ritase, belum termasuk PPN, tol, dan parkir. Express: pengiriman prioritas hari yang sama.', 'Order armada paling lambat H-1; pembatalan sepihak hari H didenda Rp 500.000.', 'Waktu bongkar muat maksimal 8 jam; kelebihan dikenakan biaya inap per 24 jam.', 'Keamanan barang selama perjalanan tanggung jawab kami; harga dapat berubah bila tarif vendor atau BBM berubah.', 'Pembayaran 30 hari setelah invoice diterima, transfer ke Bank Mandiri 120-001117384-1 a.n PT Indo Sukses Logistik.'];
  Q2.daftar({ id: 'distribusi', grup: 'lini', nama: 'Trucking Distribusi', ket: 'Tarif per ritase CDE/CDD/FUSO/TRONTON', status: 'diseragamkan', catatan: 'Diseragamkan ke kartu ringan v2: chip tipe unit dan satuan, pita per asal pick up, lencana Reguler/Express.',
    halaman: Q2.halaman([buka('tarif trucking distribusi per ritase') + dist + SK + Q2.sk(distSK) + tutup2 + Q2.ttd()], { perihal: 'Penawaran Tarif Trucking Distribusi' }) });
}
