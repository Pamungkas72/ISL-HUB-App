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
    rw('Depo → Tanjung Priok', 'per trip', 750000, 950000) + rw('Depo → Cakung', 'per trip', 900000, 1150000) + rw('Depo → Cikarang', 'per trip', 1450000, 1800000))
    + '<p class="q2-catat">Harga di atas belum termasuk PPN.</p>';
  const depoSK = SK + Q2.sk(['Operasional depo 24 jam.', 'Jam operasional stripping / stuffing: Senin - Jumat 08:00 - 17:00 (one shift), Sabtu 08:00 - 12:00.', 'Overtime charge per shift: Rp 3.500.000 (termasuk forklift 2,5 ton).', 'Forklift di atas 2,5 ton: charge dikonfirmasi terlebih dahulu sebelum kegiatan karena dikenakan oleh pihak ketiga.', 'Tarif belum termasuk pajak yang timbul.', 'Perubahan harga dapat terjadi apabila terdapat perubahan tarif vendor, BBM, atau kebijakan pemerintah.', 'Segala kerusakan atau kehilangan kontainer selama masa penyimpanan menjadi tanggung jawab PT Indo Sukses Logistik.', bank, 'Keterlambatan pembayaran dikenakan denda 2% per bulan dari nilai invoice.']);
  Q2.daftar({ id: 'depo', grup: 'lini', nama: 'Depo Container', ket: 'Storage, handling, stripping/stuffing, REPO', status: 'tetap', catatan: 'Gaya kartu ringan sudah dipakai; dirapikan: judul bagian A sampai D memakai .q2-sec (bukan caption) dan satuan seragam.',
    halaman: Q2.halaman([buka('tarif layanan depo container (storage, handling, stripping/stuffing, dan trucking REPO)') + depoA + depoC, depoB + depoSK + tutup + Q2.ttd()], { perihal: 'Penawaran Tarif Depo Container' }) });

  /* 2. CUSTOMS CLEARANCE */
  const ccW = [366, 160, 160];
  const ccA = '<div class="q2-info"><span>Port <b>Tanjung Priok</b></span><span>Jalur <b>Hijau / Merah</b></span></div>'
    + '<div class="q2-pita q2-pita--hijau">Green line <small>per kontainer</small></div>' + kt(ccW, hd('Layanan', '20 ft', '40 ft'),
    rw('Customs clearance', 'per kontainer pertama', 300000, 350000) + rw('Tambahan kontainer', 'per kontainer berikutnya', 100000, 150000) + rw1('LCL', 'maks. 2 CBM', 800000).replace('<td class="r" colspan="2">', '<td class="r" colspan="2">'))
    + '<div class="q2-pita q2-pita--merah">Red line <small>per kontainer</small></div>' + kt(ccW, hd('Layanan', '20 ft', '40 ft'),
    rw('Customs clearance', 'per kontainer pertama', 800000, 1000000) + rw('Tambahan kontainer', 'per kontainer berikutnya', 600000, 800000))
    + '<div class="q2-pita q2-pita--oranye">Airport handling <small>jalur hijau</small></div>' + kt(ccW, hd('Layanan', '', 'Harga'),
    rw1('Airport handling', '50 kg pertama', 800000) + rw1('Tambahan berat', 'per kg setelah 50 kg', 8000));
  const ccB = '<div class="q2-pita">PIB/PEB &amp; dokumen <small>layanan satu harga</small></div>' + kt(ccW, hd('Layanan', '', 'Harga'),
    rw1('PIB / PEB', 'kurang dari 15 item', 250000) + rw1('Tambahan item', 'per item di atas 15 item', 5000) + rw1('COO elektronik', 'per dokumen', 250000) + rw1('Karantina', 'per dokumen', 800000) + rw1('Fee administrasi', 'per dokumen', 100000))
    + '<p class="q2-catat">Harga di atas belum termasuk PPN, bea masuk, pajak impor, dan biaya pihak ketiga (karantina, pelabuhan).</p>';
  const ccSK = SK + Q2.sk(['Tarif belum termasuk PPN, bea masuk, pajak impor, dan biaya lain yang ditetapkan instansi pemerintah.', 'Dokumen lengkap (BL, invoice, packing list) wajib diterima paling lambat 1 hari kerja sebelum kapal tiba.', 'Jalur pemeriksaan ditentukan oleh Bea dan Cukai; tarif menyesuaikan jalur yang ditetapkan.', 'Biaya tambahan di luar penawaran akan dikonfirmasi terlebih dahulu.', 'Perubahan harga dapat terjadi apabila terdapat perubahan tarif vendor atau kebijakan pemerintah.', 'Kerugian akibat ketidaksesuaian data dokumen dari customer menjadi tanggung jawab customer.', bank, 'Keterlambatan pembayaran dikenakan denda 2% per bulan dari nilai invoice.']);
  Q2.daftar({ id: 'cc', grup: 'lini', nama: 'Customs Clearance', ket: 'Green/Red line, airport, PIB/PEB', status: 'tetap', catatan: 'Gaya kartu ringan varian C sudah dipakai; dirapikan: chip info port, pita jalur berwarna, layanan satu harga selebar dua kolom.',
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
  const trB = sec('B', 'REPO', 'Pemindahan kontainer antar depo atau pelabuhan') + kt(trW, hd('Rute', '20 ft', '40 ft'),
    tr('Depo Marunda → Tanjung Priok', 'Head Tronton', r(750000), r(950000)) + tr('Depo Cakung → Tanjung Priok', 'Head Tronton', r(900000), r(1150000)) + tr('Tanjung Priok → Depo Cikarang', 'Head Tronton', r(1450000), r(1800000)))
    + sec('C', 'Domestik', 'Pengiriman antar kota') + kt(trW, hd('Rute', '20 ft', '40 ft'),
    tr('Jakarta → Surabaya', 'Head Tronton, include solar dan tol', r(9500000), r(11500000)) + tr('Jakarta → Semarang', 'Head Tronton, include solar dan tol', r(6800000), r(8300000)) + tr('Jakarta → Medan', 'via Tol Trans Sumatera, include solar dan tol', r(14500000), r(17500000)))
    + '<p class="q2-catat">Harga di atas belum termasuk PPN.</p>';
  const trSK = SK + Q2.sk(['Tarif di atas belum termasuk pajak yang berlaku, asuransi kargo, TKBM, handling pelabuhan, dan pemilihan container empty.', 'Informasi order (permintaan armada) wajib disampaikan paling lambat H-1 sebelum jadwal pemuatan.', 'Biaya inap per 24 jam: hari pertama 50%, hari kedua 75%, hari ketiga dan seterusnya 100% dari nilai tagihan.', 'Pembatalan order secara sepihak pada hari pelaksanaan (hari H) dikenakan denda Rp 1.000.000.', 'Pembatalan muat akibat kesalahan pemilik barang, tarif dibebankan penuh kepada pemilik barang.', 'Kerusakan dan keamanan barang selama perjalanan menjadi tanggung jawab PT Indo Sukses Logistik.', 'Perubahan harga dapat terjadi apabila terdapat perubahan tarif vendor, BBM, atau kebijakan pemerintah.', bank]);
  Q2.daftar({ id: 'trailer', grup: 'lini', nama: 'Trucking Trailer', ket: 'Import/Export, REPO, Domestik per trip', status: 'tetap', catatan: 'Gaya kartu ringan Desain A + D2 sudah dipakai; dirapikan: bagian A/B/C memakai .q2-sec, rute REPO dengan panah, buntut Flatbed/Lowbed sebagai lencana.',
    halaman: Q2.halaman([buka('tarif trucking trailer per trip untuk layanan Import, Export, REPO, dan Domestik') + trA, trB + trSK + tutup + Q2.ttd()], { perihal: 'Penawaran Tarif Trucking Trailer' }) });

  /* 4. TRUCKING DISTRIBUSI */
  const dW = [186, 100, 100, 100, 100, 100];
  const sv = x => `<span class="q2-l${x === 'Express' ? ' q2-l--biru' : ''}">${x}</span>`;
  const dr = (t, s, a, b, c, d) => `<tr><td>${nm(t)}</td><td class="r">${sv(s)}</td><td class="r">${r(a)}</td><td class="r">${r(b)}</td><td class="r">${r(c)}</td><td class="r">${r(d)}</td></tr>`;
  const dH = hd('Tujuan', 'Layanan', 'CDE', 'CDD', 'FUSO', 'TRONTON');
  const dist = '<div class="q2-info"><span>Tipe unit <b>CDE, CDD, FUSO, TRONTON</b></span><span>Satuan <b>per ritase</b></span></div>'
    + '<div class="q2-pita q2-pita--oranye">Pick up Jakarta (Gudang Marunda)</div>' + kt(dW, dH,
      dr('Bekasi', 'Reguler', 650000, 850000, 1300000, 1900000) + dr('Tangerang', 'Reguler', 700000, 900000, 1400000, 2000000) + dr('Bogor', 'Express', 950000, 1250000, 1900000, 2700000) + dr('Bandung', 'Reguler', 1450000, 1850000, 2900000, 4100000) + dr('Cikarang', 'Express', 1100000, 1400000, 2200000, 3100000))
    + '<p class="q2-catat">Harga di atas belum termasuk PPN. Reguler: pengiriman terjadwal; Express: pengiriman prioritas di hari yang sama.</p>';
  const distSK = ['Tarif per ritase, belum termasuk PPN, tol, dan biaya parkir yang timbul.', 'Permintaan armada disampaikan paling lambat H-1 sebelum jadwal pemuatan; pembatalan sepihak pada hari H dikenakan denda Rp 500.000.', 'Waktu bongkar muat maksimal 8 jam; kelebihan waktu dikenakan biaya inap per 24 jam.', 'Kerusakan dan keamanan barang selama perjalanan menjadi tanggung jawab PT Indo Sukses Logistik.', 'Perubahan harga dapat terjadi apabila terdapat perubahan tarif vendor, BBM, atau kebijakan pemerintah.', bank];
  Q2.daftar({ id: 'distribusi', grup: 'lini', nama: 'Trucking Distribusi', ket: 'Tarif per ritase CDE/CDD/FUSO/TRONTON', status: 'diseragamkan', catatan: 'Diseragamkan ke kartu ringan v2: chip tipe unit dan satuan, pita per asal pick up, lencana Reguler/Express.',
    halaman: Q2.halaman([buka('tarif trucking distribusi per ritase') + dist + SK + Q2.sk(distSK.slice(0, 3)), Q2.sk(distSK.slice(3), 4) + tutup + Q2.ttd()], { perihal: 'Penawaran Tarif Trucking Distribusi' }) });
}
