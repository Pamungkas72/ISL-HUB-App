{ const r = Q2.rp;
const BUKA = t => `<p class="isl-p">Dengan hormat,<br>Terima kasih atas kepercayaan Bapak/Ibu kepada PT Indo Sukses Logistik. Menindaklanjuti permintaan penawaran Anda, bersama ini kami sampaikan tarif ${t} sebagai berikut:</p>`;
const sec = (h, b, s = '', m = '') => `<div class="q2-sec"><i>${h}</i><b>${b}</b>${s ? `<small>${s}</small>` : ''}${m ? `<span>${m}</span>` : ''}</div>`;
const info = a => `<div class="q2-info">${a.map(([k, v]) => `<span>${k} <b>${v}</b></span>`).join('')}</div>`;
/* kartu: lebar kolom (total 686), judul kolom [teks, rata-kanan?], baris [[html...]], tfoot opsional */
const kartu = (w, th, rows, tf = '') => `<table class="isl-t isl-kartu"><colgroup>${w.map(x => `<col style="width:${x}px">`).join('')}</colgroup><thead><tr>${th.map((t, i) => `<th${i ? ' class="r"' : ''}>${t}</th>`).join('')}</tr></thead><tbody>${rows.map(c => `<tr>${c.map((x, i) => i ? `<td class="r">${x}</td>` : `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody>${tf ? `<tfoot>${tf}</tfoot>` : ''}</table>`;
const nm = (b, s) => `<b>${b}</b>${s ? `<small class="isl-sat">${s}</small>` : ''}`;
const hrg = (b, s, ...p) => [nm(b, s), ...p.map(r)];
const PJK = 'Tarif belum termasuk PPN dan pajak yang timbul.';
/* S&K mengalir: o.n butir pertama di halaman ini, sisanya lanjut (nomor berlanjut) di halaman berikut; o.cut = pindah halaman setelah butir terakhir */
const H = (a, o) => Q2.halaman(a.flatMap(s => { const m = s.match(/\u0004([^\u0004]*)\u0004/); if (!m) return [s]; const it = m[1].split('\u0003'), n = o.n === 0 ? 0 : Math.min(o.n || 99, it.length), A = s.slice(0, m.index), Z = s.slice(m.index + m[0].length), h4 = '<div class="isl-h4">Syarat dan Ketentuan</div>'; if (n === 0) return [A, h4 + Q2.sk(it) + Z]; if (n < it.length) return [A + h4 + Q2.sk(it.slice(0, n)), Q2.sk(it.slice(n), n + 1) + Z]; return o.cut ? [A + h4 + Q2.sk(it), Z] : [A + h4 + Q2.sk(it) + Z]; }), o);
const sk = (...a) => `\u0004${a.join('\u0003')}\u0004`;
const TUTUP = '<p class="isl-p">Demikian penawaran ini kami sampaikan. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.</p>';
const BYR = 'Pembayaran 30 hari setelah invoice dan bukti kegiatan diterima, melalui transfer ke Bank Mandiri, Account No. 120-001117384-1, a.n PT Indo Sukses Logistik.';
const UBAH = 'Perubahan harga dapat terjadi apabila terdapat perubahan tarif vendor, BBM, atau kebijakan pemerintah.';
const biaya = 'Biaya tambahan akan dikonfirmasi terlebih dahulu sebelum kegiatan dilakukan.';
const W3 = [379, 149, 158], W3b = [330, 178, 178];

/* 1. Sewa Unit */
Q2.daftar({ id: 'sewa-unit', grup: 'lini', nama: 'Sewa Unit', ket: 'Tarif bulanan dan harian per unit', status: 'diseragamkan', catatan: 'Dari baris kunci-nilai tanpa tabel dan tabel biru tebal ke chip info dan kartu ringan.', halaman: H([
BUKA('sewa unit kendaraan') + info([['Tipe sewa', 'Lepas kunci'], ['Masa sewa', '12 bulan']]) +
sec('A', 'Tarif sewa unit', 'Per unit') +
kartu([306, 190, 190], ['Unit', 'Per bulan', 'Per hari'], [
 hrg('Pick up', 'Bak terbuka · kapasitas 1,2 ton', 6500000, 350000),
 hrg('CDE box', 'Box tertutup · kapasitas 2,5 ton', 8500000, 450000),
 hrg('CDD box', 'Box tertutup · kapasitas 4 ton', 11500000, 600000),
 hrg('Wing box', 'Box sayap · kapasitas 8 ton', 17500000, 900000)]) +
sec('B', 'Biaya tambahan', 'Dikenakan bila ada') +
kartu([306, 190, 190], ['Uraian', 'Satuan', 'Tarif'], [
 [nm('Driver', 'Termasuk BBM driver di luar kota'), 'per bulan', r(4500000)],
 [nm('Overtime', 'Di atas 10 jam per hari'), 'per jam', r(50000)],
 [nm('Helper', 'Opsional'), 'per bulan', r(3200000)]]) +
sk('Sewa lepas kunci: BBM, tol, dan parkir ditanggung penyewa.', 'Kendaraan dikembalikan dalam kondisi baik sesuai berita acara serah terima.', 'Perawatan berkala ditanggung PT Indo Sukses Logistik.', 'Kerusakan akibat kelalaian penyewa ditanggung penyewa.', PJK, UBAH, BYR) + TUTUP + Q2.ttd()
], { n: 99, cut: true, perihal: 'Penawaran Sewa Unit' }) });

/* 2. Gudang */
Q2.daftar({ id: 'gudang', grup: 'lini', nama: 'Gudang', ket: 'Storage, handling, value added', status: 'diseragamkan', catatan: 'Dari tabel biru tebal dengan baris kunci-nilai ke chip info dan tiga kartu ringan.', halaman: H([
BUKA('jasa pergudangan') + info([['Masa kontrak', '12 bulan'], ['Minimum storage', '5 hari'], ['Ukuran pallet', '1×1,2×1 m']]) +
sec('A', 'Storage', 'Penyimpanan') +
kartu([379, 149, 158], ['Layanan', 'Satuan', 'Tarif'], [
 [nm('Storage pallet', 'Minimum 5 hari'), 'per pallet / hari', r(8000)],
 [nm('Storage curah', 'Per CBM, dihitung bulanan'), 'per CBM / bulan', r(95000)]]) +
sec('B', 'Handling', 'Bongkar muat') +
kartu([379, 149, 158], ['Layanan', 'Satuan', 'Tarif'], [
 [nm('Handling in', 'Bongkar dan penataan'), 'per pallet', r(25000)],
 [nm('Handling out', 'Pengambilan dan pemuatan'), 'per pallet', r(25000)],
 [nm('Handling curah', 'Barang tanpa pallet'), 'per ton', r(65000)]]) +
sec('C', 'Value added', 'Layanan tambahan') +
kartu([379, 149, 158], ['Layanan', 'Satuan', 'Tarif'], [
 [nm('Labeling', 'Termasuk stiker'), 'per pcs', r(1500)],
 [nm('Wrapping', 'Stretch film'), 'per pallet', r(15000)]]) +
sk('Operasional gudang Senin – Sabtu 08:00 – 17:00.', 'Storage dihitung per hari, termasuk hari masuk dan keluar.', 'Barang berbahaya (DG) tidak diterima tanpa persetujuan tertulis.', 'Barang wajib diasuransikan oleh pemilik barang.', PJK, UBAH, BYR) + TUTUP + Q2.ttd()
], { n: 5, cut: true, perihal: 'Penawaran Jasa Pergudangan' }) });

/* 3. PLB */
const W4 = [330, 190, 166];
Q2.daftar({ id: 'plb', grup: 'lini', nama: 'Gudang PLB', ket: 'Customs, handling, storage PLB', status: 'diseragamkan', catatan: 'Dari tabel biru tebal bertingkat ke empat kartu ringan berlencana huruf.', halaman: H([
BUKA('jasa Gudang PLB (Pusat Logistik Berikat)') +
sec('A', 'Customs clearance PLB', 'Dokumen kepabeanan') +
kartu(W4, ['Layanan', 'Basis', 'Tarif'], [
 [nm('Pemasukan barang (BC 1.6)', 'Per dokumen'), 'per dokumen', r(1250000)],
 [nm('Pengeluaran barang (BC 2.8)', 'Per dokumen'), 'per dokumen', r(1250000)],
 [nm('Penyelesaian PIB', 'Termasuk jalur merah'), 'per dokumen', r(1500000)]]) +
sec('B', 'Handling', 'Bongkar muat') +
kartu(W4, ['Layanan', 'Basis', 'Tarif'], [
 [nm('Handling in', 'Bongkar dan penataan'), 'per pallet', r(35000)],
 [nm('Handling out', 'Pengambilan dan pemuatan'), 'per pallet', r(35000)]]) +
sec('C', 'Storage', 'Penyimpanan berikat') +
kartu(W4, ['Layanan', 'Basis', 'Tarif'], [
 [nm('Storage pallet', 'Minimum 5 hari'), 'per pallet / hari', r(12000)],
 [nm('Storage curah', 'Per CBM'), 'per CBM / bulan', r(120000)]]) +
sec('D', 'Lainnya', 'Layanan pendukung') +
kartu(W4, ['Layanan', 'Basis', 'Tarif'], [
 [nm('Pemeriksaan fisik barang', 'Didampingi petugas Bea Cukai'), 'per kegiatan', r(750000)],
 [nm('Laporan mutasi barang', 'Bulanan'), 'per laporan', r(500000)]]) +
sk('Operasional PLB Senin – Jumat 08:00 – 17:00.', 'Barang mengikuti ketentuan kepabeanan yang berlaku.', 'Biaya pihak ketiga (otoritas, pelabuhan) ditagih sesuai bukti.', PJK, UBAH, biaya, BYR) + TUTUP + Q2.ttd()
], { n: 0, cut: true, perihal: 'Penawaran Jasa Gudang PLB' }) });

/* 4. Sewa container */
Q2.daftar({ id: 'sewa-container', grup: 'lini', nama: 'Sewa Container Empty', ket: 'Tarif harian, mingguan, bulanan', status: 'diseragamkan', catatan: 'Dari tabel biru tebal ke kartu ringan tiga kolom tarif.', halaman: H([
BUKA('sewa container kosong') +
sec('A', 'Tarif sewa container', 'Per unit') +
kartu([230, 152, 152, 152], ['Tipe container', 'Harian', 'Mingguan', 'Bulanan'], [
 hrg('20 GP', 'General purpose 20 ft', 35000, 210000, 750000),
 hrg('40 GP', 'General purpose 40 ft', 55000, 330000, 1200000),
 hrg('40 HC', 'High cube 40 ft', 60000, 360000, 1300000),
 hrg('20 Reefer', 'Berpendingin 20 ft', 150000, 900000, 3200000)]) +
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

/* 6. Freight Forwarding */
const ff = [['Ocean/Air freight', 'USD 3,50 / kg', 'Chargeable weight', 800, 3.5 * 16000], ['Origin handling', 'USD 120 / shipment', 'Per shipment', 1, 120 * 16000], ['Customs clearance', 'IDR', 'Per dokumen', 1, 1500000], ['Delivery CGK ke gudang', 'IDR', 'Per shipment', 1, 2250000]];
const ffj = ff.map(x => x[3] * x[4]);
Q2.daftar({ id: 'ff', grup: 'lini', nama: 'Freight Forwarding', ket: 'Air freight import EXW', status: 'diseragamkan', catatan: 'Dari tabel biru tebal dengan bilah total navy ke chip rute, kartu ringan, dan tfoot total.', halaman: H([
BUKA('jasa freight forwarding') +
info([['Jenis', 'Air freight import · EXW'], ['Rute', 'Shanghai (PVG) → Jakarta (CGK)'], ['Basis', 'Chargeable weight']]) +
sec('A', 'Rincian biaya', 'Estimasi per pengiriman') +
kartu([200, 130, 130, 56, 170], ['Komponen biaya', 'Tarif (asal)', 'Basis', 'Qty', 'Jumlah (Rp)'], ff.map((x, i) => [nm(x[0]), x[1], x[2], nf(x[3]), r(ffj[i])]),
 `<tr><td colspan="4">Total biaya pengiriman</td><td class="r">${r(ffj.reduce((a, b) => a + b, 0))}</td></tr>`) +
'<p class="q2-catat">Jumlah dan total bersifat perkiraan berdasarkan kurs dan berat terukur; penagihan sesuai realisasi.</p>' +
sk('Tarif berlaku untuk shipment dengan chargeable weight sesuai estimasi.', 'Kurs mengikuti kurs pajak (KMK) pada tanggal pengajuan dokumen.', 'Biaya pihak ketiga (bea masuk, pajak impor) ditagih sesuai bukti.', PJK, UBAH, biaya, BYR) + TUTUP + Q2.ttd()
], { n: 99, cut: true, perihal: 'Penawaran Freight Forwarding' }) });

/* 7. Format bebas */
const W3c = [379, 149, 158];
Q2.daftar({ id: 'bebas', grup: 'lini', nama: 'Format bebas', ket: 'Lintas lini, harga per layanan', status: 'diseragamkan', catatan: 'Dari tabel biru tebal bertingkat per lini ke kartu ringan per bagian lini.', halaman: H([
BUKA('layanan lintas lini') +
sec('A', 'Depo', 'Layanan depo kontainer') +
kartu(W3c, ['Layanan', 'Satuan', 'Harga satuan'], [
 [nm('LOLO FULL'), 'per kontainer', r(150000)],
 [nm('Storage Container Dry'), 'per hari', r(60000)],
 [nm('Fee administrasi'), 'per invoice', r(60000)]]) +
sec('B', 'Customs Clearance', 'Tanjung Priok') +
kartu(W3c, ['Layanan', 'Satuan', 'Harga satuan'], [
 [nm('PIB'), 'per dokumen', r(500000)],
 [nm('Penjaluran dan pemeriksaan'), 'per kegiatan', r(750000)]]) +
sk('Operasional depo 24 jam; customs Senin – Jumat 08:00 – 17:00.', PJK, UBAH, 'Pembayaran 30 hari setelah invoice diterima, transfer ke Bank Mandiri 120-001117384-1.') + Q2.ttd()
], { perihal: 'Penawaran Layanan Logistik' }) });

/* 8. Format bebas, total project */
const pA = [['LOLO FULL', 'per kontainer', 2, 150000], ['PIB', 'per dokumen', 1, 500000]];
const pB = [['Penjaluran dan pemeriksaan', 'per kegiatan', 1, 750000], ['Handling dokumen BC', 'per dokumen', 1, 1250000]];
const pj = [...pA, ...pB].reduce((a, x) => a + x[2] * x[3], 0);
const bar = a => a.map(x => [nm(x[0]), x[1], String(x[2]), r(x[3]), r(x[2] * x[3])]);
const W5 = [250, 120, 50, 130, 136];
Q2.daftar({ id: 'bebas-project', grup: 'lini', nama: 'Format bebas, total project', ket: 'Harga per layanan dengan total project', status: 'diseragamkan', catatan: 'Dari tabel biru tebal bernomor dengan bilah total navy ke kartu ringan dengan tfoot total.', halaman: H([
BUKA('project layanan logistik') +
sec('A', 'Depo', 'Layanan depo kontainer') +
kartu(W5, ['Layanan', 'Satuan', 'Jml', 'Harga satuan', 'Total'], bar(pA)) +
sec('B', 'Customs Clearance', 'Tanjung Priok') +
kartu(W5, ['Layanan', 'Satuan', 'Jml', 'Harga satuan', 'Total'], bar(pB), `<tr><td colspan="4">Total project (belum termasuk PPN)</td><td class="r">${r(pj)}</td></tr>`) +
`<p class="q2-catat">Terbilang: Dua juta delapan ratus ribu rupiah. Jumlah dan total bersifat perkiraan volume project; penagihan sesuai realisasi.</p>` +
sk('Operasional depo 24 jam.', PJK, UBAH, biaya, 'Dengan menyetujui penawaran ini, customer dianggap menyetujui syarat dan ketentuan di atas.', BYR) + TUTUP + Q2.ttd()
], { cut: true, perihal: 'Penawaran Project Layanan Logistik' }) });
}
