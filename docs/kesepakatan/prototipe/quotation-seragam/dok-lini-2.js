{ const r = Q2.rp;
const BUKA = t => `<p class="isl-p">Dengan hormat,<br>Terima kasih atas kepercayaan Bapak kepada PT Indo Sukses Logistik. Menindaklanjuti permintaan penawaran Anda, bersama ini kami sampaikan tarif ${t} sebagai berikut:</p>`;
const sec = (h, b, s = '', m = '') => `<div class="q2-sec"><i>${h}</i><b>${b}</b>${s ? `<small>${s}</small>` : ''}${m ? `<span>${m}</span>` : ''}</div>`;
const info = a => `<div class="q2-info">${a.map(([k, v]) => `<span>${k} <b>${v}</b></span>`).join('')}</div>`;
/* kartu: lebar kolom (total 678), judul kolom [teks, rata-kanan?], baris [[html...]], tfoot opsional */
const kartu = (w, th, rows, tf = '') => `<table class="isl-t isl-kartu"><colgroup>${w.map(x => `<col style="width:${x}px">`).join('')}</colgroup><thead><tr>${th.map((t, i) => `<th${i ? ' class="r"' : ''}>${t}</th>`).join('')}</tr></thead><tbody>${rows.map(c => `<tr>${c.map((x, i) => i ? `<td class="r">${x}</td>` : `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody>${tf ? `<tfoot>${tf}</tfoot>` : ''}</table>`;
const nm = (b, s) => `<b>${b}</b>${s ? `<small class="isl-sat">${s}</small>` : ''}`;
const hrg = (b, s, ...p) => [nm(b, s), ...p.map(r)];
const PJK = 'Tarif belum termasuk PPN dan pajak yang timbul.';
/* S&K mengalir: o.n butir pertama di halaman ini, sisanya lanjut (nomor berlanjut) di halaman berikut; o.cut = pindah halaman setelah butir terakhir */
const H = (a, o) => Q2.halaman(a.flatMap(s => { const m = s.match(/\u0004([^\u0004]*)\u0004/); if (!m) return [s]; const it = m[1].split('\u0003'), n = o.n === 0 ? 0 : Math.min(o.n || 99, it.length), A = s.slice(0, m.index), Z = s.slice(m.index + m[0].length), h4 = '<div class="isl-h4">Syarat dan Ketentuan</div>'; if (n === 0) return [A, h4 + Q2.sk(it) + Z]; if (n < it.length) return [A + h4 + Q2.sk(it.slice(0, n)), Q2.sk(it.slice(n), n + 1) + Z]; return o.cut ? [A + h4 + Q2.sk(it), Z] : [A + h4 + Q2.sk(it) + Z]; }), o);
const sk = (...a) => `\u0004${a.join('\u0003')}\u0004`;
const TUTUP = '<p class="isl-p">Penawaran ini berlaku sampai dengan <b>12 Januari 2027</b>. Demikian penawaran ini kami sampaikan. Besar harapan kami dapat bekerja sama dengan Bapak. Apabila ada hal yang perlu didiskusikan, silakan menghubungi kami. Atas perhatian dan kepercayaannya, kami ucapkan terima kasih.</p>'; // sama dengan penawaran lini lain
const BYR = 'Pembayaran 30 hari setelah invoice dan bukti kegiatan diterima, melalui transfer ke Bank Mandiri, Account No. 120-001117384-1, a.n PT Indo Sukses Logistik.';
const UBAH = 'Perubahan harga dapat terjadi apabila terdapat perubahan tarif vendor, BBM, atau kebijakan pemerintah.';
const biaya = 'Biaya tambahan akan dikonfirmasi terlebih dahulu sebelum kegiatan dilakukan.';
const W3 = [379, 149, 158], W3b = [330, 178, 178];

/* 1. Sewa Unit (revisi 19 Des: tabel 5 kolom, aturan di S&K, lampiran foto otomatis) */
/* Sewa Unit v2: tabel 5 kolom, aturan lain di S&K, lembar lampiran foto (3 opsi tata letak). Data contoh = prototipe sebelumnya. */
{ const r = Q2.rp;
const sec = (h, b, s = '', tg = '') => `<div class="q2-sec"><i>${h}</i><b>${b}</b>${tg ? `<em class="su-tg su-tg--${tg[0]}">${tg[1]}</em>` : ''}${s ? `<small>${s}</small>` : ''}</div>`;
const info = a => `<div class="q2-info">${a.map(([k, v]) => `<span>${k} <b>${v}</b></span>`).join('')}</div>`;
const sk = (...a) => `\u0004${a.join('\u0003')}\u0004`;
const H = (a, o) => Q2.halaman(a.flatMap(s => { const m = s.match(/\u0004([^\u0004]*)\u0004/); if (!m) return [s]; const it = m[1].split('\u0003'), n = Math.min(o.n || 99, it.length), A = s.slice(0, m.index), Z = s.slice(m.index + m[0].length), h4 = '<div class="isl-h4">Syarat dan Ketentuan</div>'; return n < it.length ? [A + h4 + Q2.sk(it.slice(0, n)), Q2.sk(it.slice(n), n + 1) + Z] : [A + h4 + Q2.sk(it) + Z]; }), o);
const BUKA = '<p class="isl-p">Dengan hormat,<br>Terima kasih atas kepercayaan Bapak kepada PT Indo Sukses Logistik. Menindaklanjuti permintaan penawaran Anda, bersama ini kami sampaikan tarif sewa unit kendaraan sebagai berikut:</p>';
const TUTUP = '<p class="isl-p">Penawaran ini berlaku sampai dengan <b>12 Januari 2027</b>. Demikian penawaran ini kami sampaikan. Besar harapan kami dapat bekerja sama dengan Bapak. Apabila ada hal yang perlu didiskusikan, silakan menghubungi kami. Atas perhatian dan kepercayaannya, kami ucapkan terima kasih.</p>'; // sama dengan penawaran lini lain
const SUDRV = 4500000, TIPE = ['Lepas kunci', 'Dengan driver', 'Driver + operasional'];
const SU = [{ n: 'Pick up', th: '2023', ton: '1,2', cbm: '', ket: 'Bak terbuka', sewa: 6500000 }, { n: 'CDD Long', th: '2022', ton: '4', cbm: '20', ket: 'Box tertutup', sewa: 11500000 }, { n: 'Wing box', th: '2021', ton: '8', cbm: '', ket: 'Box sayap', sewa: 17500000 }];
const FOTO = [...SU.map(u => [u.n, u.th]), ['CDE box', '2023'], ['CDD box', '2022'], ['Pick up 2', '2023']];

const tabel = t => { const dr = t > 0, w = dr ? [26, 78, 56, 46, 46, 144, 116, 164] : [30, 112, 56, 52, 52, 164, 210];
 const th = ['No', 'Tipe', 'Tahun', 'Ton', 'CBM', 'Tarif sewa / bulan', ...(dr ? ['Driver / orang'] : []), 'Keterangan'], kl = dr ? ['', '', '', '', '', 'r', 'r', ''] : ['', '', '', '', '', 'r', ''];
 return `<table class="isl-t isl-kartu su-t dp-oB"><colgroup>${w.map(x => `<col style="width:${x}px">`).join('')}</colgroup><thead><tr>${th.map((x, i) => `<th class="${kl[i]}${kl[i] == 'r' ? ' lg' : ''}">${x}</th>`).join('')}</tr></thead><tbody>${SU.map((u, i) => `<tr>${[i + 1, `<b>${u.n}</b>`, u.th, u.ton, u.cbm || '—', r(u.sewa), ...(dr ? [r(SUDRV)] : []), u.ket + (dr ? ', 1 driver' : '')].map((x, j) => `<td class="${kl[j]}${kl[j] == 'r' ? ' lg' : ''}${j == kl.length - 1 ? ' k' : ''}">${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`; };

/* butir S&K: aturan komersial pindah ke sini (bukan kolom tabel) */
const UMUM = ['Tarif sewa pada tabel adalah tarif minimum per unit per bulan untuk masa sewa 12 bulan.',
 'Batas berat muatan (Ton) dan kubikasi (CBM) pada tabel adalah muatan maksimum per unit; kelebihan muatan (overload), termasuk denda dan kerusakan yang timbul, menjadi tanggung jawab penyewa.',
 'Deposit minimum 2 (dua) kali harga sewa per unit, dibayar sebelum serah terima unit dan dikembalikan di akhir masa sewa setelah dikurangi kewajiban yang belum diselesaikan. Apabila masa sewa tidak tercapai (pembatalan atau pengakhiran sepihak oleh penyewa), deposit hangus.',
 'Booking fee sebesar Rp 500.000 per unit dibayar saat pemesanan dan diperhitungkan sebagai bagian dari pembayaran sewa; apabila penyewa tidak jadi menyewa (batal), booking fee hangus.',
 'Asuransi kendaraan tidak termasuk (exclude); penyewa dapat mengasuransikan unit atas biaya sendiri.',
 'Area pemakaian dibatasi di wilayah Jabodetabek dan Jawa Barat; pemakaian di luar area wajib mendapat persetujuan tertulis dari PT Indo Sukses Logistik.',
 'Kerusakan minor pada body atau panel dikenakan biaya Rp 500.000 per panel; kerusakan mayor diperbaiki sesuai estimasi bengkel dan ditanggung penyewa.',
 'Kehilangan unit, kelengkapan, atau komponen ditanggung penyewa sebesar nilai penggantian.',
 'Unit dikembalikan dalam kondisi baik sesuai berita acara serah terima; perawatan berkala ditanggung PT Indo Sukses Logistik.'];
const KHAS = [['BBM, tol, dan parkir ditanggung penyewa.', 'Pengemudi disediakan penyewa dan wajib memiliki SIM yang sesuai dengan jenis unit.'],
 ['Driver disediakan PT Indo Sukses Logistik (1 orang per unit); uang makan dan penginapan driver di luar kota ditanggung penyewa.', 'BBM, tol, dan parkir ditanggung penyewa; overtime di atas 10 jam per hari Rp 50.000 per jam.'],
 ['Driver disediakan PT Indo Sukses Logistik (1 orang per unit); BBM, tol, dan parkir ditanggung PT Indo Sukses Logistik sesuai uang jalan per rute.', 'Rute di luar daftar uang jalan dikonfirmasi terlebih dahulu sebelum kegiatan dilakukan.']];
const SAKIT = ['Tarif belum termasuk PPN dan pajak yang timbul.', 'Perubahan harga dapat terjadi apabila terdapat perubahan tarif vendor, BBM, atau kebijakan pemerintah.', 'Pembayaran 30 hari setelah invoice dan bukti kegiatan diterima, melalui transfer ke Bank Mandiri, Account No. 120-001117384-1, a.n PT Indo Sukses Logistik.'];

/* S&K Sewa Unit (19 Des): daftar bernomor seri (tanpa kelompok). DASAR = butir yang sama untuk semua tipe; tiap tipe menambah butirnya sendiri di belakang. Isi masih draf untuk direvisi pemilik. */
const AREA = 'Jabodetabek dan Jawa Barat'; // satu sumber: chip info dan butir 4 S&K
const DASAR = ['Tarif sewa pada tabel adalah tarif minimum per unit per bulan untuk masa sewa 12 bulan.',
 'Unit diserahkan dalam kondisi siap pakai dan dikembalikan dalam kondisi baik sesuai berita acara serah terima; perawatan berkala ditanggung PT Indo Sukses Logistik.',
 'Batas berat muatan (Ton) dan kubikasi (CBM) pada tabel adalah muatan maksimum per unit; kelebihan muatan (overload), termasuk denda dan kerusakan yang timbul, menjadi tanggung jawab penyewa.',
 `Area pemakaian dibatasi di wilayah ${AREA}; pemakaian di luar area wajib mendapat persetujuan tertulis dari PT Indo Sukses Logistik.`,
 'Deposit minimum 2 (dua) kali harga sewa per unit, dibayar sebelum serah terima unit dan dikembalikan di akhir masa sewa setelah dikurangi kewajiban yang belum diselesaikan. Apabila masa sewa tidak tercapai (pembatalan atau pengakhiran sepihak oleh penyewa), deposit hangus.',
 'Booking fee sebesar Rp 500.000 per unit dibayar saat pemesanan dan diperhitungkan sebagai bagian dari pembayaran sewa; apabila penyewa tidak jadi menyewa (batal), booking fee hangus.',
 'Asuransi kendaraan tidak termasuk (exclude); penyewa dapat mengasuransikan unit atas biaya sendiri.',
 'Kerusakan minor pada body atau panel dikenakan biaya Rp 500.000 per panel; kerusakan mayor diperbaiki sesuai estimasi bengkel dan ditanggung penyewa.',
 'Kehilangan unit, kelengkapan, atau komponen ditanggung penyewa sebesar nilai penggantian.',
 'Tarif belum termasuk PPN dan pajak yang timbul. Perubahan harga dapat terjadi apabila terdapat perubahan tarif vendor, BBM, atau kebijakan pemerintah.',
 'Pembayaran 30 hari setelah invoice dan bukti kegiatan diterima, melalui transfer ke Bank Mandiri, Account No. 120-001117384-1, a.n PT Indo Sukses Logistik. Keterlambatan pembayaran dikenakan denda administrasi 2% per bulan dari nilai tagihan.'];
const TAMBAH = [['Pengemudi disediakan penyewa dan wajib memiliki SIM yang sesuai dengan jenis unit.', 'BBM, tol, dan parkir ditanggung penyewa; denda tilang dan pelanggaran lalu lintas selama masa sewa ditanggung penyewa.'],
 ['Driver disediakan PT Indo Sukses Logistik (1 orang per unit); uang makan dan penginapan driver di luar kota ditanggung penyewa.', 'PT Indo Sukses Logistik hanya menyediakan unit dan driver; seluruh biaya operasional, antara lain BBM, tol, parkir, retribusi, dan biaya operasional lainnya, ditanggung penyewa.', 'Jam kerja driver Senin sampai Sabtu: Senin sampai Jumat sekitar 10 jam per hari, Sabtu setengah hari.', 'Kerja di luar jam kerja (lembur) dikenakan Rp 35.000 per jam.'],
 ['Driver disediakan PT Indo Sukses Logistik (1 orang per unit) dan unit dioperasikan sesuai rute yang disepakati.', 'Uang jalan (Variable Cost) mencakup BBM, tol, parkir, dan biaya operasional per rute; nilainya ditetapkan dari perhitungan yang disepakati bersama sebelum dimasukkan ke quotation, dan dapat berubah sewaktu-waktu atas kesepakatan kedua pihak.', 'Rute di luar daftar uang jalan dihitung dan disepakati terlebih dahulu sebelum kegiatan dilakukan.', 'Penagihan dibuat terpisah: Fix Cost (sewa unit) mengikuti termin pembayaran di bawah, sedangkan Variable Cost (uang jalan) dibayar paling lambat {vc} hari setelah invoice dan bukti kegiatan diterima.']];

const fc = (f, ar) => `<div class="su-fc"><div class="su-f" style="--ar:${ar}"><b>${f[0]}</b><span>Foto unit</span></div><div class="su-cp"><b>${f[0]}</b><span>Tahun ${f[1]}</span></div></div>`;
const lamp = (ly, n) => { const hd = sec('L', 'Lampiran: Foto Unit', 'Penawaran Sewa Unit'); let b;
 if (ly == 'a') b = `<div class="su-g c2">${FOTO.slice(0, 3).map(f => fc(f, '4/3')).join('')}</div>`;
 else if (ly == 'b') b = FOTO.slice(0, 3).map((f, i) => `<div class="su-bk"><div class="su-f" style="--ar:16/9"><b>${f[0]}</b><span>Foto unit</span></div><div class="su-ik"><b>${f[0]}</b>${[['Tipe', SU[i].ket.split(',')[0]], ['Tahun', f[1]], ['Harga / bulan', r(SU[i].sewa)]].map(([k, v]) => `<span><small>${k}</small>${v}</span>`).join('')}</div></div>`).join('');
 else { const F = FOTO.slice(0, n); b = n == 1 ? fc(F[0], '4/3') : n == 2 ? `<div class="su-g">${F.map(f => fc(f, '2/1')).join('')}</div>` : `<div class="su-g c2">${F.map(f => fc(f, n > 4 ? '3/2' : '4/3')).join('')}</div>`; }
 return hd + b; };

Q2.daftar({ id: 'sewa-unit', grup: 'lini', nama: 'Sewa Unit', ket: 'Tarif sewa bulanan, 3 tipe sewa, lampiran foto', status: 'diseragamkan', catatan: 'Tabel hanya No, Tipe, Tahun, Harga minimum, Keterangan; aturan lain di S&K; foto unit di lembar lampiran.',
 opsi: [{ k: 'tipe', label: 'Tipe sewa', pil: TIPE.map((x, i) => [String(i), x]) }, { k: 'ly', label: 'Lampiran', pil: [['c', 'Dengan foto'], ['x', 'Tanpa foto']] }, { k: 'vc', label: 'Termin Variable Cost', pil: [['7', '7 hari'], ['14', '14 hari'], ['30', '30 hari']] }, { k: 'n', label: 'Jumlah foto', pil: [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['6', '6']] }],
 buat: op => { const t = +op.tipe, pg = [BUKA + info([['Tipe sewa', TIPE[t]], ['Masa sewa', '12 bulan'], ['Area pemakaian', AREA]]) + sec('A', 'Tarif sewa unit', t == 2 ? 'Tarif tetap per unit' : 'Per unit', t == 2 ? ['f', 'Fix Cost'] : '') + tabel(t) +
   (t == 2 ? sec('B', 'Uang jalan per rute', 'Per rit, dapat berubah bila ada penyesuaian tarif', ['v', 'Variable Cost']) + `<table class="isl-t isl-kartu"><colgroup><col style="width:506px"><col style="width:180px"></colgroup><thead><tr><th>Rute</th><th class="r">Tarif per rit</th></tr></thead><tbody><tr><td><b>Port Patimban – GD VF Subang – Depo Retur Patimban</b><small class="isl-sat">Rute 1</small></td><td class="r">${r(1250000)}</td></tr></tbody></table>` : '') +
   sk(...DASAR.slice(0, 9), ...TAMBAH[t].map(x => x.replace('{vc}', op.vc || '7')), ...DASAR.slice(9)) + TUTUP + Q2.ttd()];
  if (op.ly != 'x') pg.push(lamp(op.ly, +op.n)); return H(pg, { n: [10, 11, 9][t], perihal: 'Penawaran Sewa Unit' }); } });
}


/* 2. Gudang (dry/cold, satu tarif per varian, ditagih dari ukuran aktual tertinggi) */
{
const TUTUP = '<p class="isl-p">Penawaran ini berlaku sampai dengan <b>12 Januari 2027</b>. Demikian penawaran ini kami sampaikan. Besar harapan kami dapat bekerja sama dengan Bapak. Apabila ada hal yang perlu didiskusikan, silakan menghubungi kami. Atas perhatian dan kepercayaannya, kami ucapkan terima kasih.</p>'; // sama dengan penawaran lini lain
const sc678 = w => { const k = 678 / w.reduce((a, b) => a + b, 0), v = w.map(x => Math.floor(x * k)); v[0] += 678 - v.reduce((a, b) => a + b, 0); return v; };
const KB = (w, ...a) => kartu(sc678(w), ...a).replace('isl-kartu"', 'isl-kartu g-b"');
const L = (t, c = 'hijau') => `<span class="q2-l q2-l--${c}">${t}</span>`;
const RM = o => o.tipe !== 'dry' && o.room !== 'tidak', BUN = o => !!+o.bundel, RMIN = o => !+o.minon ? '1' : o.rmin || '3', RN0 = o => !+o.minon;
const INC = L('Include handling'); const BUKA2 = '<p class="isl-p">Dengan hormat,<br>Terima kasih atas kepercayaan Bapak kepada PT Indo Sukses Logistik. Menindaklanjuti permintaan penawaran Anda, bersama ini kami sampaikan tarif jasa pergudangan sebagai berikut:</p>';
const CHG = '<div class="g-cat"><b>Dasar penagihan storage:</b> tarif dihitung dari satuan yang menghasilkan nilai <b>tertinggi</b> antara jumlah pallet, berat (ton), atau volume (CBM) barang (chargeable).</div>';
const MN = (t, c = 'biru') => `<span class="q2-l q2-l--${c}">${t}</span>`;
const INCN = 'Include handling';
const sk = (a) => '<div class="isl-h4">Syarat dan Ketentuan</div>' + Q2.sk(a);
const ALAMAT = 'Kawasan Pergudangan Marunda Center, Blok B No. 12, Cilincing, Jakarta Utara 14150';
const SK = [`Lokasi gudang: ${ALAMAT}.`, 'Jam operasional gudang: Senin – Jumat 08:00 – 17:00, Sabtu 08:00 – 12:00 (setengah hari).', 'Kendaraan yang tiba di luar jam operasional, atau mendekati jam akhir operasional sehingga bongkar muat berlangsung melewati pukul 17:00 (Senin – Jumat) atau 12:00 (Sabtu), dikenakan biaya lembur Rp 350.000 per jam.', 'Suhu ruang dijaga sesuai rentang tertera; gangguan di luar kendali (listrik PLN, force majeure) diinformasikan segera.', 'Storage dihitung dari satuan tertinggi (pallet, ton, atau CBM), sesuai skema harian, bulanan, atau sewa 1 room.', 'Sewa 1 room dikenakan tarif penuh per bulan, berapa pun isinya. Spesifikasi ruang: 10 × 8 × 4 m (panjang × lebar × tinggi), luas 80 m², kapasitas ±40 pallet atau ±2 kontainer 20 ft.', 'Minimum masa pemakaian: tarif bulanan 1 bulan; sewa 1 room dan harga bundling (storage termasuk handling in dan out) 3 bulan. Pemakaian kurang dari minimum tetap ditagih sebesar minimum.', 'Barang berbahaya (DG) wajib dikonfirmasi sebelum masuk gudang dengan melampirkan MSDS/SDS dan spesifikasi barang.', 'Tarif belum termasuk PPN dan pajak yang timbul.', 'Pembayaran 30 hari setelah invoice diterima, melalui transfer ke Bank Mandiri, Account No. 120-001117384-1, a.n PT Indo Sukses Logistik.'];
const o = { n: 'x', perihal: 'Penawaran Jasa Pergudangan' };
const HV = [280, 160, 246];
/* value added: satuan wrapping dipilih (pallet/karton/pcs); gudang paket kecil menambah packaging dan pick &amp; pack */
const WSAT = { pallet: ['per pallet', 15000], karton: ['per karton', 3500], pcs: ['per pcs', 1200] };
const VA = o => { const w = WSAT[o.wsat] || WSAT.pallet; return sec('C', 'Value added', 'Layanan tambahan') + KB(HV, ['Layanan', 'Satuan', 'Tarif'], [[nm('Labeling', 'Termasuk stiker'), 'per pcs', r(1500)], [nm('Wrapping', 'Stretch film'), w[0], r(w[1])],
 ...(+o.kecil ? [[nm('Packaging', 'Dus, bubble wrap, dan lakban'), 'per paket', r(4500)], [nm('Pick &amp; pack', 'Pengambilan dan pengemasan pesanan'), 'per order', r(3000)], [nm('Kitting / bundling', 'Penggabungan beberapa item'), 'per set', r(2500)]] : [])]); };
const infoCold = (x = []) => info([['Tipe gudang', 'Cold storage'], ['Varian', 'Frozen · Chill room'], ['Masa kontrak', '12 bulan'], ...x]);

/* ---------- Desain baru (turunan B): satu tarif per varian, satuan tagih = ukuran aktual tertinggi ---------- */
const UT = (b) => `${r(b)}<small class="isl-sat">per pallet / ton / CBM</small>`;
const RPT = n => 'Rp ' + Number(n).toLocaleString('id-ID');
/* deposit: default = tarif room x minimum masa sewa; bisa diganti N bulan atau nominal bebas sesuai kesepakatan kontrak */
const DEPN = o => o.dm === 'bebas' ? 100000000 : 48000000 * (o.dm === '1' || o.dm === '2' ? +o.dm : +RMIN(o));
const DEP = o => RM(o) && +o.dep  ? DEPN(o) : 0;
const infoCold2 = (v, o = {}) => info([['Tipe gudang', 'Cold storage'], ['Varian', v.join(' · ')], ['Masa kontrak', '12 bulan'], ...(DEP(o) ? [['Deposit', RPT(DEP(o))]] : [])]);
/* tabel storage Cold: baris biasa, atau teks = baris pita (kepala kelompok) dalam tabel yang sama */
const tbG = (w0, th, rows, w = sc678(w0)) => `<table class="isl-t isl-kartu g-b"><colgroup>${w.map(x => `<col style="width:${x}px">`).join('')}</colgroup><thead><tr>${th.map((t, i) => `<th${i ? ' class="r"' : ''}>${t}</th>`).join('')}</tr></thead><tbody>${rows.map(c => typeof c === 'string' ? `<tr class="g-grp"><td colspan="${th.length}">${c}</td></tr>` : `<tr>${c.map((x, i) => i ? `<td class="r">${x}</td>` : `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
/* periode tarif storage per varian: bisa diubah di form (komentar 22 Des 2026) */
const PCH = o => o.pch || 'Harian', PFR = o => o.pfr || 'Bulanan', PPK = o => { const a = o.tipe === 'dry' ? [o.pdr || 'Harian'] : [...(+o.cool ? ['Harian'] : []), PCH(o), PFR(o)]; return ['Harian', 'Mingguan', 'Bulanan'].filter(x => a.includes(x)).join(', ').toLowerCase(); };
const N_cold = o => { const cool = +o.cool, MT = '<span class="g-mt">—</span>', RP = r(48000000) + '<small class="isl-sat">per room / bulan</small>';
 const pm = p => [p, p === 'Bulanan' ? MN('Min. 1 bulan') : MT], ruang = [...(cool ? [['Cool room', '15 – 20 °C', ...pm('Harian'), 22000]] : []), ['Chill room', '0 – 4 °C', ...pm(PCH(o)), 30000], ['Frozen', '−18 s.d. −25 °C', ...pm(PFR(o)), 650000]];
 const SPEK = '<small class="isl-sat">Luas 80 m² · ±40 pallet</small>';
 const room = [nm('Frozen · sewa 1 room', '−18 s.d. −25 °C') + SPEK, 'Bulanan', MN(RN0(o) ? 'Tanpa minimum' : 'Min. ' + RMIN(o) + ' bulan', 'oranye') + (BUN(o) ? '<br>' + INC : ''), RP];
 const kolom = ['Varian ruang', 'Periode', 'Minimum sewa', 'Tarif'], W = [180, 100, 160, 246];
 const std = ruang.map(([n, s2, p, mn, t]) => [nm(n, s2), p, mn, UT(t)]);
 let tabel;
 tabel = tbG(W, kolom, [...std, ...(RM(o) ? [room] : [])]);
 return BUKA2 + infoCold2([...(cool ? ['Cool room'] : []), 'Chill room', 'Frozen'], o) + sec('A', 'Storage', 'Penyimpanan berpendingin') + tabel; };
/* handling: tarif in dan out dipecah; satuan per pallet atau per revenue ton (tertinggi antara ton dan CBM) */
const HS = o => o.hand === 'rton' ? ['per revenue ton', 'Revenue ton = nilai tertinggi antara tonase dan CBM'] : ['per pallet', ''];
const N_hand = (o, bundel = 1) => { const [u, k] = HS(o), p = o.hand === 'rton'; const pc = +o.pecah; return sec('B', 'Handling', pc ? 'Bongkar muat · in dan out ditagih terpisah' : 'Bongkar muat · in dan out satu tarif') + KB(HV, ['Layanan', 'Satuan', 'Tarif'], [
  ...(pc ? [[nm('Handling in', k || 'Bongkar dan penataan'), u, r(p ? 85000 : 35000)],
  [nm('Handling out', k || 'Pengambilan dan pemuatan'), u, r(p ? 75000 : 35000)]] : [[nm('Handling in &amp; out', k || 'Bongkar, penataan, pengambilan, dan pemuatan'), u, r(p ? 160000 : 65000)]]),
  ...(+o.kont ? [[nm('Handling container 20 ft', 'Satu kegiatan: in atau out, tarif sama'), 'per container 20 ft', r(650000)], [nm('Handling container 40 ft', 'Satu kegiatan: in atau out, tarif sama'), 'per container 40 ft', r(950000)]] : []),
  ...(bundel ? [[nm('Handling in &amp; out', 'Sewa 1 room Frozen'), 'per room', '<span class="g-ink">Include handling</span>']] : [])]); };
const N_dry = o => BUKA2 + info([['Tipe gudang', 'Dry storage'], ['Status', o.rak === 'floor' ? 'Non-racking (on floor)' : 'Racking'], ['Masa kontrak', '12 bulan']]) + sec('A', 'Storage', o.rak === 'floor' ? 'Penyimpanan kering · on floor (tanpa rak, lantai saja)' : 'Penyimpanan kering') +
 KB([180, 100, 160, 246], ['Varian ruang', 'Periode', 'Minimum sewa', 'Tarif (ukuran tertinggi)'], [[o.rak === 'floor' ? nm('Non-racking', 'On floor, tanpa rak') : nm('Racking', 'Pallet di rak'), o.pdr || 'Harian', '<span class="g-mt">—</span>', UT(o.rak === 'floor' ? 6500 : 8000)]]) +
 N_hand(o, 0);
const skK = o => +o.kont ? ['Tarif handling container 20/40 ft berlaku per satu kegiatan (in atau out).'] : [];
const skR0 = o => o.hand === 'rton' ? ['Handling per revenue ton dihitung dari nilai tertinggi antara tonase dan CBM' + (+o.pecah ? '.' : '; tarif handling sudah mencakup in dan out.')] : (+o.pecah ? [] : ['Tarif handling sudah mencakup in dan out.']);
const skR = o => [...skR0(o), ...skK(o)];
const skList = o => { const cold = o.tipe !== 'dry', bun = BUN(o), rm = RM(o);
 return SK.filter(x => (cold || !/^(Suhu ruang|Minimum masa)/.test(x)) && (rm || !x.startsWith('Sewa 1 room dikenakan'))).map(x => x.startsWith('Storage dihitung') ? 'Storage ditagih dari nilai aktual tertinggi di lapangan antara jumlah pallet, berat (ton), atau volume (CBM), dikalikan tarif varian ruang, sesuai periode ' + PPK(o) + (rm ? ', atau sewa 1 room.' : '.') : x.startsWith('Minimum masa') ? 'Minimum masa pemakaian: ' + (/bulanan/.test(PPK(o)) ? 'tarif bulanan 1 bulan' + (rm && !RN0(o) ? '; ' : '') : '') + (rm && !RN0(o) ? `sewa 1 room ${bun ? 'dengan harga bundling (storage termasuk handling in dan out) ' : ''}${RMIN(o)} bulan` : '') + '. Pemakaian kurang dari minimum tetap ditagih sebesar minimum.' : x); };
const skDep = o => { if (!DEP(o)) return []; const n = o.dm === '1' || o.dm === '2' ? o.dm : RMIN(o), v = `${n} bulan × Rp 48.000.000 = ${RPT(DEP(o))}`; const d = o.dm === 'bebas' ? `sebesar ${RPT(DEP(o))} sesuai kesepakatan kontrak` : o.dm ? (o.dm === 'min' ? `sebesar nilai minimum masa sewa (${v})` : `sebesar ${n} bulan sewa (${v})`) : `sebesar nilai minimum masa sewa (${v})`; return [`Deposit sewa 1 room ${d}, dibayar sebelum penyimpanan dimulai dan dikembalikan di akhir masa sewa setelah dikurangi kewajiban yang belum diselesaikan. Apabila masa sewa minimum tidak tercapai, deposit hangus.`]; };
const skItems = o => { const L2 = skList(o), i = L2.findIndex(x => x.startsWith('Storage ditagih')); const j = L2.findIndex(x => x.startsWith('Minimum masa')); const L3 = j < 0 ? L2 : [...L2.slice(0, j + 1), ...skDep(o), ...L2.slice(j + 1)]; const i3 = L3.findIndex(x => x.startsWith('Storage ditagih')); return [...L3.slice(0, i3), ...skR(o), ...L3.slice(i3)]; };
const skn = o => sk(skItems(o));
/* S&K mengalir: sebagian butir mengisi sisa halaman 1 (tanpa ruang kosong), sisanya lanjut di halaman 2 */
const skBagi = o => { const it = skItems(o), berat = 2 * (+o.kecil) + 2 * (+o.kont) + (+o.cool) + (+o.pecah) + (DEP(o) ? 1 : 0) + (o.tipe === 'dry' ? -1 : 0); const n = Math.min(it.length, berat >= 2 ? 0 : berat === 1 ? 2 : 3); return n ? ['<div class="isl-h4">Syarat dan Ketentuan</div>' + Q2.sk(it.slice(0, n)), Q2.sk(it.slice(n), n + 1) + TUTUP + Q2.ttd()] : [skn(o) + TUTUP + Q2.ttd()]; };
const GFOTO = o => [['Tampak depan', 'Gerbang dan area parkir'], ['Dock loading', 'Bongkar muat kontainer'], o.tipe === 'dry' ? ['Area storage', o.rak === 'floor' ? 'On floor' : 'Rak pallet'] : ['Area Frozen', '−18 s.d. −25 °C'], o.tipe === 'dry' ? ['Area handling', 'Staging dan sortir'] : ['Area Chill', '0 – 4 °C'], ['Area penerimaan', 'Pengecekan barang masuk'], ['Fasilitas', 'Panel, genset, dan CCTV']].slice(0, Math.min(6, +o.nfoto || 4));
/* judul dan keterangan tiap foto diisi di form (maks. 6 foto per lembar lampiran) */
const lampG = o => { const F = GFOTO(o), ar = F.length > 4 ? '3/2' : '4/3'; return sec('L', 'Lampiran: Foto Gudang', ALAMAT) + `<div class="su-g c2">${F.map(f => `<div class="su-fc"><div class="su-f" style="--ar:${ar}"><b>${f[0]}</b><span>Foto gudang</span></div><div class="su-cp"><b>${f[0]}</b><span>${f[1]}</span></div></div>`).join('')}</div>`; };
const bgn0 = o => {
 const [k1, k2] = skBagi(o), p1 = o.tipe === 'dry' ? N_dry(o) + VA(o) : N_cold(o) + N_hand(o, RM(o) && BUN(o) ? 1 : 0) + VA(o); return k2 ? [p1 + k1, k2] : [p1, k1]; };
const bgn = o => o.foto === 'x' ? bgn0(o) : [...bgn0(o), lampG(o)];
/* kolom Catatan (desain B, dipilih 22 Des 2026): keterangan di bawah nama pindah ke kolom sendiri; dipakai Gudang, Gudang PLB, Sewa Container */
Q2.catat = h => { if (typeof document === 'undefined') return h; const d = document.createElement('div'); d.innerHTML = h;
 d.querySelectorAll('table.g-b').forEach(t => { if (!t.querySelector('tbody td:first-child .isl-sat')) return; const n = t.querySelectorAll('col').length, w = t.classList.contains('g-3') ? [150, 162, 122, 122, 128] : n > 3 ? [122, 146, 86, 148, 182] : t.classList.contains('g-2') ? [170, 190, 162, 162] : [166, 188, 152, 172];
  [...t.querySelectorAll('tbody tr')].forEach(tr => { const sm = [...tr.cells[0].querySelectorAll('.isl-sat')], c = tr.insertCell(1); c.className = 'ct-b'; c.innerHTML = sm.map(x => x.innerHTML).join('<br>'); sm.forEach(x => x.remove()); });
  t.classList.add('g-ct'); t.querySelector('colgroup').innerHTML = w.map(x => `<col style="width:${x}px">`).join(''); t.tHead.rows[0].cells[0].insertAdjacentHTML('afterend', '<th>Catatan</th>'); });
 return d.innerHTML; };
Q2.daftar({ id: 'gudang', grup: 'lini', nama: 'Gudang', ket: 'Satu template; Dry atau Cold dipilih di form', status: 'diseragamkan',
 catatan: 'Satu template. Di form user memilih tipe: Dry storage (status Racking atau Non-racking/on floor) atau Cold storage (Chill room dan Frozen; Cool room opsional, suhu bisa diubah). Satu tarif per varian, ditagih dari ukuran aktual tertinggi (pallet, ton, atau CBM); periode harian/bulanan, minimum sewa, sewa 1 room dan bundling handling. Pilih di bilah bawah judul untuk melihat hasilnya (khusus prototipe).',
 opsi: [{ k: 'tipe', label: 'Tipe gudang', pil: [['cold', 'Cold storage'], ['dry', 'Dry storage']] }, { k: 'cool', label: 'Cold', tog: 'Cool room (tampil)' }, { k: 'pch', label: 'Periode Chill room', pil: [['Harian', 'Harian'], ['Mingguan', 'Mingguan'], ['Bulanan', 'Bulanan']] }, { k: 'pfr', label: 'Periode Frozen', pil: [['Bulanan', 'Bulanan'], ['Mingguan', 'Mingguan'], ['Harian', 'Harian']] }, { k: 'hand', label: 'Handling', pil: [['pallet', 'Per pallet'], ['rton', 'Per revenue ton']] }, { k: 'pecah', tog: 'Pisah in dan out' }, { k: 'kont', tog: 'Handling container 20/40 ft (satu kegiatan)', def: 1 }, { k: 'room', label: 'Sewa 1 room', pil: [['ada', 'Ada tarif sewa 1 room'], ['tidak', 'Tanpa sewa 1 room']] }, { k: 'bundel', tog: 'Saklar: Bundling room (include handling)', def: 1 }, { k: 'dep', tog: 'Saklar: Deposit sewa room' }, { k: 'dm', label: 'Nilai deposit', pil: [['min', 'Sesuai minimum masa (default)'], ['1', '1 bulan'], ['2', '2 bulan'], ['bebas', 'Nominal bebas']] }, { k: 'minon', tog: 'Saklar: Minimum sewa room', def: 1 }, { k: 'rmin', label: 'Lama minimum sewa room', pil: [['3', '3 bulan'], ['6', '6 bulan'], ['12', '12 bulan']] }, { k: 'foto', label: 'Lampiran', pil: [['c', 'Dengan foto gudang'], ['x', 'Tanpa foto']] }, { k: 'nfoto', label: 'Jumlah foto (maks. 6)', pil: [['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6']] }, { k: 'wsat', label: 'Satuan wrapping', pil: [['pallet', 'Per pallet'], ['karton', 'Per karton'], ['pcs', 'Per pcs']] }, { k: 'kecil', label: 'Value added', tog: 'Layanan paket kecil (packaging, pick & pack)' }, { k: 'rak', label: 'Dry', pil: [['rack', 'Racking'], ['floor', 'Non-racking (on floor)']] }, { k: 'pdr', label: 'Periode Dry', pil: [['Harian', 'Harian'], ['Mingguan', 'Mingguan'], ['Bulanan', 'Bulanan']] }],
 buat: o => Q2.halaman(bgn(o).map(Q2.catat), { n: 'x', perihal: 'Penawaran Jasa Pergudangan' }), halaman: Q2.halaman(bgn({ tipe: 'cold', hand: 'pallet', kont: 1 }).map(Q2.catat), { n: 'x', perihal: 'Penawaran Jasa Pergudangan' }) });
}

/* 3. PLB: blok mengalir otomatis (diukur di DOM) sehingga tidak ada ruang kosong; tiap layanan opsional */
const tp = (h, ket, rows) => sec(h, ...ket) + kartu([280, 160, 238], ['Layanan', 'Satuan', 'Tarif'], rows.map(([n, b, v]) => [n, b, r(v)])).replace('isl-kartu"', 'isl-kartu g-b"');
const g2 = s => s.replace('isl-kartu"', 'isl-kartu g-b g-2"');
const RT = 'Revenue ton = nilai aktual tertinggi antara tonase dan CBM', pk = (a, b) => r(a) + `<small class="isl-sat">${b}</small>`;
const PLB = {
 a: L => tp(L, ['PLB administrasi service', 'Dokumen kepabeanan dan segel'], [
  [nm('Pemasukan barang (BC 1.6 / 2.7 / 4.0 / 4.1)', 'Per dokumen'), 'per dokumen', 1250000],
  [nm('Pengeluaran barang (BC 2.8 / 3.3 / P3BET)', 'Per dokumen'), 'per dokumen', 1250000],
  [nm('E-Seal', 'Segel elektronik'), 'per container', 150000]]),
 b: L => sec(L, 'Customs clearance handling', 'Penanganan kepabeanan per kontainer atau LCL') + g2(kartu([280, 199, 199], ['Layanan', 'Pertama', 'Selanjutnya'], [
  [nm('Handling 20 ft', 'Per container'), pk(450000, 'container pertama'), pk(300000, 'container berikutnya')],
  [nm('Handling 40 ft', 'Per container'), pk(700000, 'container pertama'), pk(450000, 'container berikutnya')],
  [nm('Handling LCL', 'Tonase atau CBM, mana yang lebih tinggi'), pk(600000, '2 ton / 2 CBM pertama'), pk(250000, 'per ton / CBM tambahan')]])),
 c: L => tp(L, ['Handling', 'Bongkar muat · per container atau per revenue ton'], [
  [nm('Handling container 20 ft', 'Satu kegiatan: in atau out, tarif sama'), 'per container 20 ft', 650000],
  [nm('Handling container 40 ft', 'Satu kegiatan: in atau out, tarif sama'), 'per container 40 ft', 950000],
  [nm('Handling in', RT), 'per revenue ton', 85000],
  [nm('Handling out', RT), 'per revenue ton', 75000]]),
 d: L => tp(L, ['Lift on / lift off dan moving', 'Pemindahan container dan kargo · per revenue ton'], [
  [nm('Lift on / lift off 20 ft', 'Naik atau turun container 20 ft'), 'per revenue ton', 90000],
  [nm('Lift on / lift off 40 ft', 'Naik atau turun container 40 ft'), 'per revenue ton', 120000],
  [nm('Moving / shifting', 'Pemindahan pallet atau kargo dengan forklift'), 'per revenue ton', 60000]]),
 e: L => sec(L, 'Storage', 'Penyimpanan berikat · indoor atau outdoor, harian atau bulanan') + g2(kartu([280, 199, 199], ['Layanan', 'Harian', 'Bulanan'], [
  [nm('Storage indoor', RT), pk(12000, 'per revenue ton / hari'), pk(300000, 'per revenue ton / bulan')],
  [nm('Storage outdoor', RT), pk(8000, 'per revenue ton / hari'), pk(200000, 'per revenue ton / bulan')],
  [nm('Storage curah indoor', RT), pk(10000, 'per revenue ton / hari'), pk(250000, 'per revenue ton / bulan')],
  [nm('Storage curah outdoor', RT), pk(6000, 'per revenue ton / hari'), pk(160000, 'per revenue ton / bulan')]])),
 f: L => sec(L, 'Trucking', 'Tarik kontainer dari pelabuhan ke gudang PLB atau sebaliknya') + g2(kartu([280, 199, 199], ['Rute', '20 ft', '40 ft'], [
  [nm('Tanjung Priok → Gudang PLB', 'per trip'), r(750000), r(950000)],
  [nm('Gudang PLB → Tanjung Priok', 'per trip'), r(750000), r(950000)],
  [nm('Pelabuhan lain → Gudang PLB', 'per trip, sesuai rute'), r(900000), r(1150000)]])),
 g: L => tp(L, ['Lainnya', 'Layanan pendukung'], [
  [nm('Lartas', 'Pengurusan larangan dan pembatasan'), 'per dokumen', 1500000],
  [nm('Surveyor', 'Pemeriksaan oleh surveyor'), 'per kegiatan', 1200000],
  [nm('Inspection', 'Inspeksi barang'), 'per kegiatan', 750000],
  [nm('Inventory management (inbound dan outbound)', 'Pengelolaan stok, penerimaan, dan pengeluaran barang'), 'per bulan', 2500000],
  [nm('Pemeriksaan fisik barang', 'Didampingi petugas Bea Cukai'), 'per kegiatan', 750000],
  [nm('Laporan mutasi barang', 'Bulanan'), 'per laporan', 500000]]),
 h: L => sec(L, 'Overtime', 'Di luar jam kerja operasional') + g2(kartu([280, 199, 199], ['Layanan', 'Hari kerja', 'Hari libur'], [
  [nm('Overtime', 'Tarif hari kerja dan hari libur berbeda'), pk(350000, 'per jam'), pk(400000, 'per jam')]]))
};
const PLB_NAMA = { b: 'Customs clearance handling', d: 'Lift on / lift off dan moving', e: 'Storage', f: 'Trucking', g: 'Lainnya', h: 'Overtime' };
const ALAMAT_PLB = 'Kawasan Berikat Marunda Center, Blok B No. 12, Cilincing, Jakarta Utara 14150';
const plbSK = o => { const e = +o.e, wk = +o.sab ? '17:00 (Senin – Jumat) atau 12:00 (Sabtu)' : '17:00', mn = (o.masa || '3, 6, 12').includes(',') ? '3, 6, hingga 12' : o.masa; return [
 `<b>Lokasi gudang PLB:</b> ${ALAMAT_PLB}. <b>Jam operasional</b> Senin – Jumat 08:00 – 17:00${+o.sab ? ', Sabtu 08:00 – 12:00 (setengah hari)' : ''}.` + (+o.h && +o.ot ? ` Kendaraan yang tiba di luar jam operasional, atau bongkar muat yang berlangsung melewati pukul ${wk}, dikenakan <b>overtime</b> sesuai tarif Overtime (hari kerja atau hari libur).` : ''),
 '<b>Handling</b> dihitung per <b>revenue ton</b> (nilai aktual <b>tertinggi</b> antara tonase dan CBM) atau per <b>container 20/40 ft</b> (berlaku per satu kegiatan, in atau out)' + (e ? '; storage (indoor atau outdoor) ditagih harian atau bulanan sesuai skema yang dipilih.' : '.'),
 ...(e && (+o.mb || +o.md) ? [[+o.mb ? '<b>Minimum pemakaian storage 1 bulan.</b>' : '', +o.md ? `<b>Tarif bulanan</b> hanya untuk sewa <b>dedicated</b> (min. ${o.luas || '2.000'} m², min. ${mn} bulan) dan <b>ditagih penuh satu bulan</b>; di luar itu tarif harian.` : ''].filter(Boolean).join(' ')] : []),
 ...(e && +o.dp ? [`<b>Deposit</b> sewa dedicated sebesar <b>${o.dep || 'nilai minimum masa sewa'}</b>, dibayar sebelum penyimpanan dimulai dan dikembalikan di akhir masa sewa setelah dikurangi kewajiban yang belum diselesaikan; <b>deposit hangus</b> bila masa sewa minimum tidak tercapai.`] : []),
 'Barang mengikuti ketentuan <b>kepabeanan</b> yang berlaku.' + (+o.dg ? ' Barang berbahaya (<b>DG</b>) wajib dikonfirmasi sebelum masuk gudang dengan melampirkan MSDS/SDS dan spesifikasi barang.' : ''),
 ...(+o.f ? ['<b>Tarif trucking</b> per trip, belum termasuk biaya pelabuhan, lift on / lift off, dan penumpukan.'] : []),
 `<b>Biaya pihak ketiga</b> (otoritas, pelabuhan) dan <b>reimbursement</b> ditagih sesuai bukti, dengan termin pembayaran <b>${o.tr || 7} hari</b> setelah invoice dan bukti diterima.`,
 `<b>${PJK}</b> ${UBAH} ${biaya}`,
 BYR.replace('30 hari', '<b>' + (o.tj || 30) + ' hari</b>').replace('Pembayaran ', '<b>Pembayaran jasa</b> ')]; };
const PLB_FOTO = [['Tampak depan', 'Gerbang dan area parkir'], ['Area bongkar muat', 'Dock dan lapangan container'], ['Area storage indoor', 'Gudang berikat'], ['Area storage outdoor', 'Lapangan penumpukan'], ['Area pemeriksaan', 'Pemeriksaan barang bersama Bea Cukai'], ['Fasilitas', 'CCTV, e-seal, dan pagar pengaman']];
const lampP = o => { const F = PLB_FOTO.slice(0, +o.nfoto || 4), ar = F.length > 4 ? '3/2' : '4/3'; return sec('L', 'Lampiran: Foto Gudang PLB', ALAMAT_PLB) + `<div class="su-g c2">${F.map(f => `<div class="su-fc"><div class="su-f" style="--ar:${ar}"><b>${f[0]}</b><span>Foto gudang</span></div><div class="su-cp"><b>${f[0]}</b><span>${f[1]}</span></div></div>`).join('')}</div>`; };
/* muat bila isi satu halaman (hal. 1 atau lanjutan) tidak melewati batas isi */
const PLB_O = { perihal: 'Penawaran Jasa Gudang PLB', n: 0 };
const muat = (isi, lanjut) => { const w = document.createElement('div'); w.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden'; w.innerHTML = Q2.halaman(lanjut ? ['', isi] : [isi], PLB_O).pop(); document.body.appendChild(w); const b = w.querySelector('.isl-body'), ok = b.scrollHeight <= b.clientHeight + 1; w.remove(); return ok; };
/* blok tabel yang tidak muat dipecah per baris (min. 2 baris di halaman ini); kepala tabel diulang di lanjutannya */
const potong = (u, cur, lanjut) => { const i = u.indexOf('<tbody>'), j = u.indexOf('</tbody>'); if (i < 0) return null; const rows = u.slice(i + 7, j).match(/<tr>[\s\S]*?<\/tr>/g) || []; if (rows.length < 3) return null; const kepala = u.slice(0, i + 7), ekor = u.slice(j); let k = 0; while (k < rows.length - 1 && muat(cur + kepala + rows.slice(0, k + 1).join('') + ekor, lanjut)) k++; if (k < 2) return null; return [kepala + rows.slice(0, k).join('') + ekor, u.match(/<table[\s\S]*?<\/thead>/)[0] + '<tbody>' + rows.slice(k).join('') + ekor]; };
const pakPLB = o => {
 const ks = Object.keys(PLB).filter(k => k === 'a' || k === 'c' || +o[k]), U = ks.map((k, i) => Q2.catat(PLB[k]('ABCDEFGH'[i]))), S = plbSK(o);
 U[0] = BUKA('<b>jasa Gudang PLB (Pusat Logistik Berikat)</b>') + U[0];
 S.forEach((t, i) => { const x = Q2.sk([t], i + 1); U.push(i === 0 ? '<div class="isl-h4">Syarat dan Ketentuan</div>' + x : x); });
 U.push(TUTUP.replace('Atas perhatian dan kepercayaannya, kami ucapkan terima kasih.', '<b>Atas perhatian dan kepercayaannya, kami ucapkan terima kasih.</b>') + Q2.ttd());
 const P = []; let cur = '';
 if (typeof document === 'undefined' || !document.body) P.push(U.join(''));
 else { U.forEach(u0 => { let u = u0; while (u) { if (!cur || muat(cur + u, P.length)) { cur += u; u = ''; } else { const s = potong(u, cur, P.length); if (s) { P.push(cur + s[0]); cur = ''; u = s[1]; } else { P.push(cur); cur = ''; } } } }); P.push(cur); }
 return Q2.halaman(+o.ft ? [...P, lampP(o)] : P, PLB_O);
};
const PLB_DEF = { ot: 1, mb: 1, md: 1, dp: 1, dg: 1, b: 1, d: 1, e: 1, f: 1, g: 1, h: 1, ft: 1 };
Q2.daftar({ id: 'plb', grup: 'lini', nama: 'Gudang PLB', ket: 'Customs, handling, storage PLB', status: 'diseragamkan', catatan: 'Empat tabel gaya Gudang; blok mengalir otomatis tanpa ruang kosong. Nyalakan atau matikan layanan di bilah bawah judul (khusus prototipe) untuk melihat hasilnya; huruf blok menyesuaikan.',
 opsi: [...Object.entries(PLB_NAMA).map(([k, t]) => ({ k, tog: t, def: 1 })), { k: 'ft', tog: 'Lampiran foto gudang', def: 1 }, { k: 'tr', label: 'TOP reimburse/pihak ketiga (isian)', pil: [['7', '7 hari'], ['14', '14 hari']] }, { k: 'tj', label: 'TOP jasa (isian)', pil: [['30', '30 hari'], ['14', '14 hari'], ['45', '45 hari'], ['60', '60 hari']] }, { k: 'ot', tog: 'Butir overtime di S&K', def: 1 }, { k: 'mb', tog: 'Butir minimum 1 bulan storage', def: 1 }, { k: 'md', tog: 'Min. luas & masa sewa (dedicated)', def: 1 }, { k: 'dp', tog: 'Deposit sewa', def: 1 }, { k: 'nfoto', label: 'Jumlah foto (judul & keterangan diisi di form)', pil: [['4', '4 foto'], ['6', '6 foto'], ['2', '2 foto']] }, { k: 'sab', tog: 'Jam Sabtu (08:00 – 12:00)' }, { k: 'dg', tog: 'Butir barang berbahaya (DG)', def: 1 }, { k: 'luas', label: 'Min. luas sewa (isian)', pil: [['2.000', '2.000 m²'], ['1.000', '1.000 m²'], ['3.000', '3.000 m²'], ['5.000', '5.000 m²']] }, { k: 'dep', label: 'Besaran deposit (isian)', pil: [['nilai minimum masa sewa', 'Sesuai min. masa sewa'], ['Rp 50.000.000', 'Rp 50.000.000'], ['Rp 100.000.000', 'Rp 100.000.000'], ['2 bulan tarif sewa', '2 bulan sewa']] }, { k: 'masa', label: 'Min. masa sewa (isian)', pil: [['3, 6, 12', '3 / 6 / 12 bulan'], ['3', '3 bulan'], ['6', '6 bulan'], ['12', '12 bulan']] }],
 buat: pakPLB, get halaman() { return pakPLB(PLB_DEF); } });

/* 4. Sewa container */
Q2.daftar({ id: 'sewa-container', grup: 'lini', nama: 'Sewa Container Empty', ket: 'Tarif harian, mingguan, bulanan', status: 'diseragamkan', catatan: 'Kartu ringan tiga kolom tarif dengan kolom Catatan, seragam dengan Gudang dan PLB.', halaman: H([
BUKA('sewa container kosong') +
sec('A', 'Tarif sewa container', 'Per unit') +
Q2.catat(kartu([230, 152, 152, 152], ['Tipe container', 'Harian', 'Mingguan', 'Bulanan'], [
 hrg('20 GP', 'General purpose 20 ft', 35000, 210000, 750000),
 hrg('40 GP', 'General purpose 40 ft', 55000, 330000, 1200000),
 hrg('40 HC', 'High cube 40 ft', 60000, 360000, 1300000),
 hrg('20 Reefer', 'Berpendingin 20 ft', 150000, 900000, 3200000)]).replace('isl-kartu"', 'isl-kartu g-b g-3"')) +
sk('Sewa minimum 1 hari; kondisi container dicek bersama saat serah terima.', 'Kerusakan atau kehilangan ditanggung penyewa.', PJK, UBAH, BYR) + Q2.ttd()
], { perihal: 'Penawaran Sewa Container Empty' }) });

/* 5. Open Yard */
const lahan = [['Area A (paving)', 1000, 45000], ['Area B (beton)', 500, 55000]];
const tot = lahan.reduce((a, x) => a + x[1] * x[2], 0);
const nf = n => n.toLocaleString('id-ID');
Q2.daftar({ id: 'open-yard', grup: 'lini', nama: 'Open Yard', ket: 'Sewa lahan per m² per bulan', status: 'diseragamkan', catatan: 'Dari tabel biru tebal ke dua kartu ringan, chip info, dan kartu spesifikasi lahan.', halaman: H([
BUKA('sewa lahan Open Yard') +
info([['Masa sewa', 'Minimum 12 bulan'], ['Deposit', '2 bulan sewa'], ['Pembayaran', 'Di muka per 3 bulan'], ['Minimum luas', '1.000 m²']]) +
sec('A', 'Sewa lahan', 'Per bulan') +
kartu([270, 100, 158, 158], ['Uraian', 'Luas', 'Tarif / m² / bulan', 'Per bulan'], lahan.map(([u, l, t]) => [nm(u), `${nf(l)} m²`, r(t), r(l * t)]),
 `<tr><td colspan="3">Total sewa per bulan</td><td class="r">${r(tot)}</td></tr>`) +
sec('B', 'Layanan tambahan', 'Di luar sewa lahan') +
kartu([330, 178, 178], ['Uraian', 'Satuan', 'Harga'], [
 [nm('Listrik dan air', 'Berdasarkan meteran'), 'sesuai pemakaian', 'Sesuai pemakaian'],
 [nm('Keamanan tambahan', 'Penjaga khusus'), 'per bulan', r(6500000)],
 [nm('Alat berat (forklift / reach stacker)', 'Termasuk operator'), 'per jam', r(450000)]]) +
sec('C', 'Spesifikasi lahan', 'Kondisi fasilitas') +
kartu([190, 153, 190, 153], ['Spesifikasi', 'Keterangan', 'Spesifikasi', 'Keterangan'], [
 [nm('Permukaan'), 'Beton', nm('Akses'), '24 jam'],
 [nm('Penerangan'), 'Lampu sorot', nm('Keamanan'), 'CCTV dan satpam'],
 [nm('Drainase'), 'Tersedia', nm('Pagar'), 'Tembok keliling']].map(x => x)).replace('isl-kartu"', 'isl-kartu q2-polos"') +
sk('Masa sewa minimum 12 bulan, dibayar di muka per 3 bulan.', 'Deposit 2 bulan sewa dikembalikan di akhir masa sewa.', 'Minimum luas sewa 1.000 m².', 'Penyewa wajib menjaga kebersihan dan keselamatan area.', PJK, UBAH, BYR) + TUTUP + Q2.ttd()
], { n: 5, cut: true, perihal: 'Penawaran Sewa Open Yard' }) });

/* 6. Freight Forwarding: blok mengikuti arah (Import/Export/Domestik), moda, dan Incoterm / jenis layanan; atau satu tarif lumpsum */
const KURS = 16000, FMOD = { air: 'Air freight', fcl: 'Sea freight FCL', lcl: 'Sea freight LCL' };
const usd = n => 'USD ' + n.toLocaleString('id-ID', { minimumFractionDigits: n % 1 ? 2 : 0 }), idr = n => 'IDR ' + nf(n);
const RUTE = { imp: { air: 'Shanghai (PVG) → Jakarta (CGK)', fcl: 'Shanghai (CNSHA) → Tanjung Priok', lcl: 'Shanghai (CNSHA) → Tanjung Priok' }, exp: { air: 'Jakarta (CGK) → Singapore (SIN)', fcl: 'Tanjung Priok → Rotterdam (NLRTM)', lcl: 'Tanjung Priok → Rotterdam (NLRTM)' }, dom: { air: 'Jakarta (CGK) → Makassar (UPG)', fcl: 'Tanjung Priok → Tanjung Perak, Surabaya', lcl: 'Tanjung Priok → Tanjung Perak, Surabaya' } };
const BASIS = { air: 'Chargeable weight (kg)', fcl: 'Per container 40 ft', lcl: 'Revenue ton (W/M)' }, QTY = { air: 800, fcl: 1, lcl: 6 }, SAT = { air: 'per kg', fcl: 'per container', lcl: 'per W/M' };
const TERM = { exw: 'EXW', fob: 'FOB', cif: 'CIF' }, DOMN = { d2d: 'Door to door', d2p: 'Door to port', p2d: 'Port to door', p2p: 'Port to port' };
/* blok per Incoterm: O origin, F freight, D destination, K customs + delivery (hanya import) */
const FBLOK = { imp: { exw: 'OFDK', fob: 'FDK', cif: 'DK' }, exp: { exw: 'O', fob: 'O', cif: 'OF' } }, DBLOK = { d2d: 'OFD', d2p: 'OF', p2d: 'FD', p2p: 'F' };
const FJUD = { imp: { O: ['Origin charges', 'Di negara asal · hingga barang dimuat'], F: ['Freight', 'Pengangkutan internasional'], D: ['Destination charges', 'Di Indonesia · terminal dan dokumen'], K: ['Customs clearance & delivery', 'Pengurusan impor dan pengiriman ke gudang'] }, exp: { O: ['Origin charges', 'Di Indonesia · hingga barang dimuat'], F: ['Freight', 'Pengangkutan internasional'], D: ['Destination charges', 'Di negara tujuan'] } };
/* baris: [nama, ket, mata uang, tarif, satuan, qty]; mata uang USD dikonversi ke Rp dengan kurs contoh */
const FROW = (o, k) => { const m = o.moda, a = o.arah, im = a === 'imp', Q = QTY[m]; const B = {
 O: { air: [['Pick up gudang → bandara', 'Trucking inland', 'USD', 90, 'per shipment', 1], ['Export customs clearance', 'Pengurusan PEB / dokumen asal', 'USD', 60, 'per dokumen', 1], ['Origin terminal handling', 'Penanganan kargo di bandara asal', 'USD', 0.08, 'per kg', Q], ['Document fee (AWB)', '', 'USD', 35, 'per AWB', 1]],
  fcl: [['Pick up gudang → pelabuhan', 'Trucking inland container 40 ft', 'USD', 180, 'per container', 1], ['Export customs clearance', 'Pengurusan PEB / dokumen asal', 'USD', 70, 'per dokumen', 1], ['Terminal handling charge (THC) origin', '', 'USD', 120, 'per container', 1], ['Document fee (B/L)', '', 'USD', 45, 'per B/L', 1]],
  lcl: [['Pick up gudang → CFS', 'Trucking inland LCL', 'USD', 95, 'per shipment', 1], ['Export customs clearance', 'Pengurusan PEB / dokumen asal', 'USD', 70, 'per dokumen', 1], ['CFS handling origin', 'Konsolidasi dan stuffing', 'USD', 12, 'per W/M', Q], ['Document fee (B/L)', '', 'USD', 45, 'per B/L', 1]] },
 F: { air: [['Air freight', 'Minimum charge USD 120 per shipment', 'USD', 3.5, 'per kg', Q], ['Fuel & security surcharge', 'Dapat berubah mengikuti maskapai', 'USD', 0.45, 'per kg', Q]],
  fcl: [['Ocean freight 40 ft', 'Pelayaran sesuai jadwal', 'USD', 1850, 'per container', 1], ['BAF & surcharge pelayaran', 'Dapat berubah mengikuti pelayaran', 'USD', 150, 'per container', 1]],
  lcl: [['Ocean freight LCL', 'Tertinggi antara ton dan CBM · min. 1 W/M', 'USD', 45, 'per W/M', Q], ['Surcharge LCL', 'Dapat berubah mengikuti pelayaran', 'USD', 6, 'per W/M', Q]] },
 D: im ? { air: [['Airport terminal & handling', 'Bongkar, simpan sementara, release', 'IDR', 1200, 'per kg', Q], ['Delivery order / HAWB release', '', 'IDR', 350000, 'per AWB', 1], ['Document fee', '', 'IDR', 250000, 'per shipment', 1]],
  fcl: [['Terminal handling charge (THC) destination', '', 'IDR', 2350000, 'per container', 1], ['Delivery order (DO) fee', '', 'IDR', 600000, 'per B/L', 1], ['Lift on / lift off & document', '', 'IDR', 450000, 'per container', 1]],
  lcl: [['CFS handling & devanning', 'Bongkar dan penataan di CFS', 'IDR', 185000, 'per W/M', Q], ['Delivery order (DO) fee', '', 'IDR', 600000, 'per B/L', 1], ['Document fee', '', 'IDR', 250000, 'per shipment', 1]] }[m]
  : { air: [['Airport terminal & handling', '', 'USD', 0.1, 'per kg', Q], ['Delivery order / HAWB release', '', 'USD', 25, 'per AWB', 1], ['Document fee', '', 'USD', 20, 'per shipment', 1]],
  fcl: [['Terminal handling charge (THC) destination', '', 'USD', 150, 'per container', 1], ['Delivery order (DO) fee', '', 'USD', 40, 'per B/L', 1], ['Document fee', '', 'USD', 30, 'per shipment', 1]],
  lcl: [['CFS handling & devanning', '', 'USD', 14, 'per W/M', Q], ['Delivery order (DO) fee', '', 'USD', 40, 'per B/L', 1], ['Document fee', '', 'USD', 30, 'per shipment', 1]] }[m],
 K: { air: [['Customs clearance (PIB)', 'Pengurusan dokumen impor', 'IDR', 1500000, 'per dokumen', 1], ['Trucking bandara → gudang', 'Jabodetabek', 'IDR', 2250000, 'per shipment', 1]],
  fcl: [['Customs clearance (PIB)', 'Pengurusan dokumen impor', 'IDR', 1500000, 'per dokumen', 1], ['Trucking Tanjung Priok → gudang', 'Container 40 ft, Jabodetabek', 'IDR', 3200000, 'per container', 1]],
  lcl: [['Customs clearance (PIB)', 'Pengurusan dokumen impor', 'IDR', 1500000, 'per dokumen', 1], ['Trucking CFS → gudang', 'Jabodetabek', 'IDR', 2250000, 'per shipment', 1]] } }; return k === "D" ? B.D : B[k][m]; };
const fJml = x => x[5] * x[3] * (x[2] === 'USD' ? KURS : 1), fAsal = x => (x[2] === 'USD' ? usd(x[3]) : idr(x[3]));
const FW = [226, 118, 118, 48, 168];
const fTab = (rows, jml, lbl) => `<table class="isl-t isl-kartu g-b ff-t"><colgroup>${FW.map(x => `<col style="width:${x}px">`).join('')}</colgroup><thead><tr>${['Komponen biaya', 'Tarif (asal)', 'Satuan', 'Qty', 'Jumlah (Rp)'].map((t, i) => `<th${i ? ' class="r"' : ''}>${t}</th>`).join('')}</tr></thead><tbody>${rows.map(x => `<tr><td>${nm(x[0], x[1])}</td><td class="r">${fAsal(x)}</td><td class="r">${x[4]}</td><td class="r">${nf(x[5])}</td><td class="r">${r(fJml(x))}</td></tr>`).join('')}<tr><td colspan="4" class="ff-sub">${lbl}</td><td class="r">${r(jml)}</td></tr></tbody></table>`;
const dTab = (w, th, rows) => kartu(w, th, rows).replace('isl-kartu"', 'isl-kartu g-b"');
const DROW = (o, k) => { const m = o.moda; return { O: { air: [['Pick up door → bandara', 'Trucking dari lokasi shipper', 'per kg · min. Rp 250.000', 1800], ['Handling & terminal asal', '', 'per kg', 900]], fcl: [['Pick up door → pelabuhan', 'Container 20 ft', 'per container 20 ft', 1650000], ['Pick up door → pelabuhan', 'Container 40 ft', 'per container 40 ft', 2150000], ['Terminal handling charge (THC) asal', '', 'per container', 1100000]], lcl: [['Pick up door → CFS', 'Trucking dari lokasi shipper', 'per CBM · min. 1 CBM', 185000], ['CFS handling asal', 'Konsolidasi dan stuffing', 'per CBM', 95000]] }[m],
 F: { air: [['Air freight domestik', 'Min. charge Rp 285.000 per shipment', 'per kg', 9500], ['Fuel & security surcharge', '', 'per kg', 1200]], fcl: [['Ocean freight 20 ft', 'Pelayaran sesuai jadwal', 'per container 20 ft', 4200000], ['Ocean freight 40 ft', 'Pelayaran sesuai jadwal', 'per container 40 ft', 6800000], ['Surcharge pelayaran', '', 'per container', 350000]], lcl: [['Ocean freight LCL', 'Tertinggi antara ton dan CBM', 'per W/M', 520000], ['Surcharge LCL', '', 'per W/M', 45000]] }[m],
 D: { air: [['Delivery bandara → door', 'Trucking ke alamat penerima', 'per kg · min. Rp 250.000', 1800], ['Handling & terminal tujuan', '', 'per kg', 900]], fcl: [['Delivery pelabuhan → door', 'Container 20 ft', 'per container 20 ft', 1850000], ['Delivery pelabuhan → door', 'Container 40 ft', 'per container 40 ft', 2450000], ['Terminal handling charge (THC) tujuan', '', 'per container', 1100000]], lcl: [['Delivery CFS → door', 'Trucking ke alamat penerima', 'per CBM · min. 1 CBM', 205000], ['CFS handling tujuan', 'Devanning dan penataan', 'per CBM', 95000]] }[m] }[k]; };
const DJUD = { O: ['Pickup & handling asal', 'Door ke pelabuhan atau bandara asal'], F: ['Freight', 'Pengangkutan laut atau udara domestik'], D: ['Delivery & handling tujuan', 'Pelabuhan atau bandara tujuan ke door'] };
/* lumpsum: satu tarif untuk seluruh kegiatan, tanpa rincian blok */
const LUMP = { imp: { air: 5200000, fcl: 62000000, lcl: 14800000 }, exp: { air: 9800000, fcl: 54000000, lcl: 12500000 }, dom: { air: 8100000, fcl: 12500000, lcl: 4200000 } };
const FINC = { imp: { O: 'Origin charges', F: 'Freight', D: 'Destination charges', K: 'Customs clearance & delivery' }, exp: { O: 'Origin charges', F: 'Freight', D: 'Destination charges' }, dom: { O: 'Pickup & handling asal', F: 'Freight', D: 'Delivery & handling tujuan' } };
/* Informasi pengiriman: tampil sebelum tabel tarif; baris tertentu muncul sesuai Incoterm / layanan */
const FPOL = { imp: { air: ['Shanghai Pudong (PVG)', 'Soekarno-Hatta (CGK)'], fcl: ['Shanghai (CNSHA)', 'Tanjung Priok, Jakarta (IDJKT)'], lcl: ['Shanghai (CNSHA)', 'Tanjung Priok, Jakarta (IDJKT)'] }, exp: { air: ['Soekarno-Hatta (CGK)', 'Singapore Changi (SIN)'], fcl: ['Tanjung Priok, Jakarta (IDJKT)', 'Rotterdam (NLRTM)'], lcl: ['Tanjung Priok, Jakarta (IDJKT)', 'Rotterdam (NLRTM)'] }, dom: { air: ['Soekarno-Hatta (CGK)', 'Sultan Hasanuddin, Makassar (UPG)'], fcl: ['Tanjung Priok, Jakarta', 'Tanjung Perak, Surabaya'], lcl: ['Tanjung Priok, Jakarta', 'Tanjung Perak, Surabaya'] } };
const FBRG = { air: ['Gross 640 kg · chargeable 800 kg', '8 pallet · 120×100×110 cm · 10,6 CBM', 'Paletan'], fcl: ['Gross 18.500 kg', '1 × container 40 ft High Cube · 67 CBM', 'Container (FCL)'], lcl: ['Gross 3.200 kg · 6 W/M', '12 pallet · 120×100×100 cm · 6 CBM', 'Paletan (LCL)'] };
const FJDW = { air: ['5 Jan 2027', '7 Jan 2027'], fcl: ['8 Jan 2027', '24 Jan 2027'], lcl: ['8 Jan 2027', '28 Jan 2027'] }, FJDD = { air: ['8 Jan 2027', '9 Jan 2027'], fcl: ['8 Jan 2027', '12 Jan 2027'], lcl: ['8 Jan 2027', '14 Jan 2027'] };
const ffInfo = o => { const a = o.arah, m = o.moda, dom = a === 'dom', air = m === 'air', [pol, pod] = FPOL[a][m], [brt, dim, mu] = FBRG[m], [etd, eta] = (dom ? FJDD : FJDW)[m], blok = dom ? DBLOK[o.dom] : FBLOK[a][o.term], T = o.term;
 const shp = a === 'imp' ? 'Shanghai Huaxin Trading Co., Ltd' : dom ? 'PT Sinar Makmur Abadi' : 'PT Sinar Makmur Abadi', csg = a === 'imp' ? 'PT Sinar Makmur Abadi' : dom ? 'PT Mitra Distribusi Timur' : 'Van der Berg Trading B.V.';
 const jenis = (air ? 'Udara' : 'Laut') + (dom ? ' · Domestik' : a === 'imp' ? ' · Import' : ' · Export');
 const adaPick = dom ? /d2/.test(o.dom) && o.dom !== 'p2d' && o.dom !== 'p2p' : blok.includes('O') && (a === 'exp' || T === 'exw'), adaDlv = dom ? o.dom === 'd2d' || o.dom === 'p2d' : blok.includes('K');
 const eT = dom || a === 'imp' && T !== 'cif' || a === 'exp', eA = dom || a === 'imp' || (a === 'exp' && T === 'cif');
 const IK = { s: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1M19.4 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.9 5.3 2.8 7.8M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6M12 10v4M12 2v3"/></svg>', a: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>' };
 const kut = [['Jenis cargo', 'General cargo · suku cadang mesin'], ['Berat', brt], ['Dimensi', dim]], hsc = dom ? [] : [['HS code', '8483.40']], inc = dom ? [] : [['Incoterm', TERM[T]]], kur = dom ? [] : [['Kurs', `USD 1 = Rp ${nf(KURS)} (contoh)`]];
 const lokP = air ? 'AOL' : 'POL', lokD = air ? 'AOD' : 'POD', mid = air ? IK.a : IK.s, TAG = '<span class="ff-tag">Informasi pengiriman</span>';
 const alm = [...(adaPick ? [['Pick up', 'Jl. Industri Raya No. 8, Cikarang, Bekasi']] : []), ...(adaDlv ? [['Kirim ke', 'Jl. Raya Cakung Cilincing No. 12, Jakarta Utara']] : [])];
 /* A: jalur rute besar di atas, pihak dan kargo sebagai baris ringkas */
 const ch = (k, x) => `<span><small>${k}</small><b>${x}</b></span>`;
 return `<div class="ff-inf ffa">${TAG}<div class="rt"><div class="e"><small>${lokP}</small><b>${pol}</b>${eT ? `<i>ETD ${etd}</i>` : ''}</div><div class="m"><em>${jenis}</em><span class="ln">${mid}</span><em>${mu}${dom ? '' : ' · ' + TERM[T]}</em></div><div class="e r"><small>${lokD}</small><b>${pod}</b>${eA ? `<i>ETA ${eta}</i>` : ''}</div></div><div class="pb">${ch('Shipper', shp)}${ch('Consignee', csg)}</div><div class="kg">${[...kut, ...hsc, ...kur].map(([k, x]) => ch(k, x)).join('')}</div>${alm.length ? `<div class="pb">${alm.map(([k, x]) => ch(k, x)).join('')}</div>` : ''}</div>`; };
const ffUnit = o => { const a = o.arah, m = o.moda, dom = a === 'dom', blok = dom ? DBLOK[o.dom] : FBLOK[a][o.term], mod = dom ? m : m, U = [];
 U.push(BUKA('<b>jasa freight forwarding</b>') + ffInfo(o));
 if (o.rinci === 'lump') { const v = LUMP[a][m], nmL = dom ? DOMN[o.dom] : `${FMOD[m]} ${a === 'imp' ? 'import' : 'export'} · ${TERM[o.term]}`, inc = [...blok].map(k => FINC[a][k]), tak = dom ? ['Asuransi cargo', 'Barang berbahaya (DG)'] : ['Bea masuk, PPN, dan pajak impor', 'Asuransi cargo', 'Demurrage, detention, dan storage pelabuhan'].filter(x => a === 'imp' || !/Bea masuk/.test(x));
  const tb = dom ? dTab([280, 160, 238], ['Layanan', 'Satuan', 'Tarif'], [[nm(nmL, RUTE.dom[m]), SAT[m] + (m === 'fcl' ? ' 40 ft' : ''), r(v)]]) : fTab([[nmL, RUTE[a][m], 'IDR', v, SAT[m] + (m === 'fcl' ? ' 40 ft' : ''), 1]].map(x => (x[2] = 'USD', x[3] = Math.round(v / KURS), x)), v, 'Total tarif lumpsum');
  U.push(sec('A', 'Tarif lumpsum', 'Satu tarif untuk seluruh kegiatan, tidak dirinci') + tb + info(inc.map(x => ['✓', x])) + info(tak.map(x => ['–', 'Belum termasuk: ' + x])));
 } else { const sub = {}; [...blok].forEach((k, i) => { const L = 'ABCD'[i], rows = dom ? DROW(o, k) : FROW(o, k), jud = dom ? DJUD[k] : FJUD[a][k];
   if (dom) U.push(sec(L, ...jud) + dTab([280, 160, 238], ['Komponen biaya', 'Satuan', 'Tarif'], rows.map(x => [nm(x[0], x[1]), x[2], r(x[3])]))); else { sub[k] = rows.reduce((s, x) => s + fJml(x), 0); U.push(sec(L, ...jud) + fTab(rows, sub[k], 'Subtotal ' + jud[0])); } });
  if (!dom) { const ks = [...blok], T = ks.reduce((s, k) => s + sub[k], 0); if (ks.length > 1) U.push(sec('R', 'Ringkasan estimasi', `Kurs contoh Rp ${nf(KURS)} per USD`) + `<table class="isl-t isl-kartu g-b"><colgroup><col style="width:510px"><col style="width:168px"></colgroup><thead><tr><th>Blok biaya</th><th class="r">Jumlah (Rp)</th></tr></thead><tbody>${ks.map((k, i) => `<tr><td>${nm(FJUD[a][k][0])}</td><td class="r">${r(sub[k])}</td></tr>`).join('')}<tr><td class="ff-sub">Total estimasi</td><td class="r">${r(T)}</td></tr></tbody></table>`); U.push('<p class="q2-catat">Jumlah dan total bersifat perkiraan berdasarkan kurs dan berat atau volume terukur; penagihan sesuai realisasi.</p>'); } }
 const ska = [], imp = a === 'imp', lcl = m === 'lcl';
 ska.push(dom ? `Tarif berlaku untuk layanan <b>${DOMN[o.dom]}</b>; kegiatan di luar blok yang tertulis pada tabel tidak termasuk dalam tarif.` : `Tarif mengikuti Incoterm <b>${TERM[o.term]}</b>; kegiatan di luar blok yang tertulis pada tabel tidak termasuk dalam tarif.` + (imp && o.term === 'cif' ? ' Biaya origin dan freight menjadi tanggungan supplier sesuai Incoterm tersebut.' : !imp && o.term !== 'cif' ? ' Freight dan seluruh biaya setelah barang dimuat menjadi tanggungan buyer.' : !imp ? ' Biaya di negara tujuan menjadi tanggungan consignee.' : ''));
 ska.push(m === 'air' ? 'Perhitungan memakai <b>chargeable weight</b>, yaitu nilai tertinggi antara berat aktual dan berat volumetrik (1 CBM = 167 kg).' : m === 'fcl' ? 'Tarif berlaku per container; ukuran dan jumlah container sesuai konfirmasi booking.' : 'Perhitungan memakai <b>revenue ton (W/M)</b>, yaitu nilai tertinggi antara ton dan CBM, dengan minimum 1 W/M.');
 ska.push('Berat, dimensi, jenis cargo' + (dom ? '' : ', dan HS code') + ' pada Informasi pengiriman bersumber dari customer. Selisih hasil timbang atau ukur aktual' + (dom ? '' : ' dan ketidaksesuaian HS code') + ' dapat mengubah tarif dan ditagih sesuai realisasi.');
 if (!dom) ska.push('Tarif dalam USD dikonversi ke Rupiah dengan <b>kurs pajak (KMK)</b> pada tanggal pengajuan dokumen; estimasi pada tabel memakai kurs contoh.');
 ska.push('Surcharge ' + (m === 'air' ? 'maskapai (fuel, security, peak season)' : 'pelayaran (BAF, CAF, PSS, peak season, war risk)') + ' dapat berubah sewaktu-waktu mengikuti ketetapan ' + (m === 'air' ? 'maskapai' : 'pelayaran') + '.');
 /* biaya pihak ketiga di luar tarif, sesuai arah dan moda */
 const p3 = dom ? [m === 'air' ? '<b>maskapai</b> (perubahan booking, penalti, kargo tertahan)' : '<b>pelayaran</b> (perubahan booking, penalti, re-delivery)', '<b>pelabuhan / bandara</b> (penumpukan, storage, demurrage, detention, TKBM tambahan)', 'karantina dan perizinan bila diperlukan']
  : [(m === 'air' ? '<b>maskapai</b>' : '<b>pelayaran</b>') + ' di luar tarif (perubahan booking, penalti pembatalan, re-delivery, kargo tertahan)', ...(lcl ? ['<b>co-loader</b> (consol, deconsol, CFS, dan biaya konsolidasi lain)'] : []), '<b>pelabuhan / bandara / terminal</b> (penumpukan, storage, demurrage, detention, lift on / lift off tambahan' + (imp ? ', pemeriksaan fisik dan jalur merah' : ', VGM') + ')', imp ? '<b>karantina, surveyor, dan Lartas</b>' : '<b>karantina, fumigasi, dan sertifikat</b> (COO, Form E, dan sejenisnya)', imp ? '<b>pajak masuk</b>: bea masuk, PPN impor, PPh pasal 22, dan pungutan lain yang ditetapkan pemerintah' : '<b>bea keluar</b> bila ada, serta bea dan pajak di negara tujuan bila menjadi tanggungan pengirim'];
 ska.push('<b>Biaya pihak ketiga tidak termasuk dalam tarif</b> dan ditagih sesuai bukti, antara lain biaya ' + p3.join('; ') + '. Pengaturan lain mengikuti dokumen tagihan pihak ketiga.');
 ska.push('Jadwal (ETD/ETA) dan transit time bersifat estimasi dan tidak mengikat. Barang berbahaya (DG) atau barang khusus (reefer, over dimension) wajib dikonfirmasi lebih dulu dan dikenakan tarif tersendiri. Asuransi cargo tidak termasuk dan dapat dipasang atas permintaan customer.', PJK, UBAH, biaya, BYR);
 ska.forEach((t, i) => U.push((i === 0 ? '<div class="isl-h4">Syarat dan Ketentuan</div>' : '') + Q2.sk([t], i + 1)));
 U.push(TUTUP + Q2.ttd()); return U; };
const FF_O = { perihal: 'Penawaran Freight Forwarding', n: 0 };
const muatF = (isi, lanjut) => { const w = document.createElement('div'); w.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden'; w.innerHTML = Q2.halaman(lanjut ? ['', isi] : [isi], FF_O).pop(); document.body.appendChild(w); const b = w.querySelector('.isl-body'), ok = b.scrollHeight <= b.clientHeight + 1; w.remove(); return ok; };
const potongF = (u, cur, lanjut) => { const i = u.indexOf('<tbody>'), j = u.indexOf('</tbody>'); if (i < 0) return null; const rows = u.slice(i + 7, j).match(/<tr>[\s\S]*?<\/tr>/g) || []; if (rows.length < 4) return null; const kepala = u.slice(0, i + 7), ekor = u.slice(j); let k = 0; while (k < rows.length - 2 && muatF(cur + kepala + rows.slice(0, k + 1).join('') + ekor, lanjut)) k++; if (k < 2) return null; return [kepala + rows.slice(0, k).join('') + ekor, u.match(/<table[\s\S]*?<\/thead>/)[0] + '<tbody>' + rows.slice(k).join('') + ekor]; };
const pakFF = o => { const U = ffUnit(o), P = []; let cur = '';
 if (typeof document === 'undefined' || !document.body) return Q2.halaman([U.join('')], FF_O);
 U.forEach(u0 => { let u = u0; while (u) { if (!cur || muatF(cur + u, P.length)) { cur += u; u = ''; } else { const s = potongF(u, cur, P.length); if (s) { P.push(cur + s[0]); cur = ''; u = s[1]; } else { P.push(cur); cur = ''; } } } }); P.push(cur); return Q2.halaman(P, FF_O); };
const FF_DEF = { arah: 'imp', moda: 'air', term: 'exw', dom: 'd2d', rinci: 'rinci' };
Q2.daftar({ id: 'ff', grup: 'lini', nama: 'Freight Forwarding', ket: 'Import, export, domestik; air, FCL, LCL', status: 'diseragamkan', catatan: 'Satu template. Blok biaya mengikuti Incoterm (Import/Export: Origin, Freight, Destination, Customs & delivery) atau jenis layanan (Domestik: Door to door, Door to port, Port to door, Port to port; hanya IDR). Atau satu tarif lumpsum tanpa rincian. Pilih di bilah bawah judul untuk melihat hasilnya (khusus prototipe).',
 opsi: [{ k: 'arah', label: 'Arah', pil: [['imp', 'Import'], ['exp', 'Export'], ['dom', 'Domestik']] }, { k: 'moda', label: 'Moda', pil: [['air', 'Air freight'], ['fcl', 'Sea FCL'], ['lcl', 'Sea LCL']] }, { k: 'term', label: 'Incoterm (Import/Export)', pil: [['exw', 'EXW'], ['fob', 'FOB'], ['cif', 'CIF']] }, { k: 'dom', label: 'Layanan (Domestik)', pil: [['d2d', 'Door to door'], ['d2p', 'Door to port'], ['p2d', 'Port to door'], ['p2p', 'Port to port']] }, { k: 'rinci', label: 'Penyajian tarif', pil: [['rinci', 'Dirinci per blok'], ['lump', 'Lumpsum satu tarif']] }],
 buat: pakFF, get halaman() { return pakFF(FF_DEF); } });

}
