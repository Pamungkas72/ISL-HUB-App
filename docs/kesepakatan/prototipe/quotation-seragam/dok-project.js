/* Quotation Project lintas lini: Clearance → Gudang → Trucking dalam satu penawaran (ID + EN dari satu generator). */
{ const r = Q2.rp;
const bangun = en => {
  const T = (a, b) => en ? b : a;
  const cg = '<colgroup><col style="width:379px"><col style="width:149px"><col style="width:149px"></colgroup>';
  const kartu = (kolom, baris) => `<table class="isl-t isl-kartu">${cg}<thead><tr><th>${kolom[0]}</th><th class="r">${kolom[1]}</th><th class="r">${kolom[2]}</th></tr></thead><tbody>${baris.map(b => `<tr><td><b>${b[0]}</b>${b[1] ? `<small class="isl-sat">${b[1]}</small>` : ''}</td>${b[2]}</tr>`).join('')}</tbody></table>`;
  const dua = (a, b) => `<td class="r">${r(a)}</td><td class="r">${r(b)}</td>`;
  const satu = a => `<td class="r" colspan="2">${r(a)}</td>`;
  const sec = (h, b, s, kanan) => `<div class="q2-sec"><i>${h}</i><b>${b}</b><small>${s}</small><span>${kanan}</span></div>`;
  const k = [T('Layanan', 'Service'), '20 ft', '40 ft'];
  const ring = [[300000, 350000], [1320000, 1930000], [2200000, 2900000]];
  const tot = [0, 1].map(i => ring.reduce((s, x) => s + x[i], 0));
  const bd = (h, n, s, i) => `<tr><td><i class="bd">${h}</i><b>${n}</b><small class="isl-sat">${s}</small></td>${dua(ring[i][0], ring[i][1])}</tr>`;
  const h1 = `<p class="isl-p">${T('Dengan hormat, bersama ini kami sampaikan penawaran jasa logistik terpadu untuk pengiriman impor kontainer FCL Anda, mulai dari pengurusan kepabeanan di Pelabuhan Tanjung Priok, penyimpanan di gudang kami di Cakung, hingga pengiriman trailer ke lokasi Anda, dalam satu penawaran dan satu penanggung jawab.', 'Dear Sir/Madam, we are pleased to submit our integrated logistics quotation for your FCL import shipments, from customs clearance at Tanjung Priok Port and storage at our Cakung warehouse to trailer delivery to your site, under a single quotation and a single point of contact.')}</p>
<div class="isl-h4">${T('Alur layanan', 'Service flow')}</div>
<div class="q2-alur" style="--n:3"><div><i>A</i><b>Customs Clearance</b><small>Tanjung Priok · ${T('impor FCL', 'FCL import')}</small></div><div><i>B</i><b>${T('Gudang', 'Warehouse')}</b><small>Cakung · storage + handling</small></div><div><i>C</i><b>Trucking Trailer</b><small>${T('Gudang → pabrik customer Cikarang', 'Warehouse → customer plant, Cikarang')}</small></div></div>
<div class="isl-h4">${T('Ringkasan estimasi biaya', 'Estimated cost summary')}</div>
<table class="isl-t isl-kartu q2-ring">${cg}<thead><tr><th>${T('Tahap', 'Stage')}</th><th class="r">20 ft</th><th class="r">40 ft</th></tr></thead><tbody>${bd('A', 'Customs Clearance', T('Jasa clearance green line, per kontainer', 'Green line clearance service, per container'), 0)}${bd('B', T('Gudang', 'Warehouse'), T('Handling in/out + storage 7 hari', 'Handling in/out + 7 days storage'), 1)}${bd('C', 'Trucking Trailer', T('1 trip, Tanjung Priok → Cikarang', '1 trip, Tanjung Priok → Cikarang'), 2)}</tbody><tfoot><tr><td>${T('Estimasi total per kontainer', 'Estimated total per container')}</td>${dua(tot[0], tot[1])}</tr></tfoot></table>
<p class="q2-catat">${T('Estimasi untuk 1 kontainer dengan asumsi storage 7 hari; tagihan mengikuti realisasi dan rincian tarif di bagian A–C.', 'Estimate for 1 container assuming 7 days of storage; invoices follow actual services and the tariffs detailed in sections A–C.')}</p>`;
  const hA = `${sec('A', 'Customs Clearance', T('Tarif kepabeanan', 'Customs tariffs'), 'Tanjung Priok, Jakarta')}
<div class="q2-info"><span>Port <b>Tanjung Priok</b></span><span>${T('Jenis', 'Type')} <b>${T('Impor FCL', 'FCL import')}</b></span></div>
<div class="q2-pita q2-pita--hijau">Green line <small>${T('per kontainer', 'per container')}</small></div>
${kartu(k, [[T('Jasa clearance', 'Clearance service'), T('per kontainer', 'per container'), dua(300000, 350000)], [T('Tambahan kontainer', 'Additional container'), T('per kontainer berikutnya', 'per next container'), dua(100000, 150000)]])}
<div class="q2-pita q2-pita--merah">Red line <small>${T('per kontainer', 'per container')}</small></div>
${kartu(k, [[T('Jasa clearance', 'Clearance service'), T('per kontainer', 'per container'), dua(800000, 1000000)], [T('Tambahan kontainer', 'Additional container'), T('per kontainer berikutnya', 'per next container'), dua(600000, 800000)]])}
<div class="q2-pita">${T('Dokumen', 'Documents')}</div>
${kartu([T('Layanan', 'Service'), T('Tarif', 'Rate'), ''], [['PIB / PEB', T('per dokumen, kurang dari 15 item', 'per document, under 15 items'), satu(250000)], [T('COO elektronik', 'Electronic COO'), T('per dokumen', 'per document'), satu(250000)], [T('Karantina', 'Quarantine'), T('per dokumen', 'per document'), satu(800000)], [T('Fee administrasi', 'Administration fee'), T('per pengurusan', 'per clearance'), satu(100000)]]).replace('<th class="r"></th>', '').replace('<th class="r">' + T('Tarif', 'Rate') + '</th>', `<th class="r" colspan="2">${T('Tarif', 'Rate')}</th>`)}`;
  const hB = `${sec('B', T('Gudang', 'Warehouse'), 'Storage + handling', 'Cakung, Jakarta Timur')}
<div class="q2-info"><span>${T('Masa kontrak', 'Contract term')} <b>${T('6 bulan', '6 months')}</b></span><span>${T('Minimum', 'Minimum')} <b>${T('5 hari storage', '5 days storage')}</b></span></div>
${kartu(k, [['Handling in', T('per kontainer', 'per container'), dua(450000, 650000)], ['Handling out', T('per kontainer', 'per container'), dua(450000, 650000)], [T('Storage per hari', 'Storage per day'), T('per kontainer per hari', 'per container per day'), dua(60000, 90000)], ['Stripping', T('per kontainer', 'per container'), dua(850000, 1250000)], ['Stuffing', T('per kontainer', 'per container'), dua(850000, 1250000)]])}`;
  const hC = `${sec('C', 'Trucking Trailer', T('Pengiriman darat', 'Land delivery'), 'Jabodetabek')}
<div class="q2-pita">Import · Pick up Tanjung Priok</div>
${kartu([T('Tujuan', 'Destination'), '20 ft', '40 ft'], [['Cakung', '', dua(1100000, 1500000)], ['Cikarang', T('pabrik customer', 'customer plant'), dua(2200000, 2900000)], ['Karawang', '', dua(2700000, 3500000)], ['Bekasi', '', `<td class="r">${r(1500000)}</td><td class="r"><div class="ln"><span class="q2-l q2-l--oranye">Flatbed</span>${r(2100000)}</div></td>`]])}
<p class="q2-catat">${T('Harga di atas belum termasuk PPN.', 'Prices above exclude VAT.')}</p>`;
  const hS = `<div class="isl-h4">${T('Syarat dan Ketentuan', 'Terms and Conditions')}</div>
<div class="q2-skg"><i class="u">U</i>${T('Umum', 'General')}</div>
${Q2.sk(en ? ['Prices exclude VAT; VAT is charged according to prevailing regulations.', 'Payment terms: 30 days after the invoice is received.', 'Late payment is subject to a penalty of 2% per month of the outstanding amount.', 'Payment is made to Bank Mandiri account 120-001117384-1 in the name of PT Indo Sukses Logistik.', 'Rates may be adjusted if fuel prices or vendor tariffs change, with prior written notice.', 'This quotation is valid until 31 December 2026.'] : ['Harga belum termasuk PPN; PPN dikenakan sesuai ketentuan yang berlaku.', 'Termin pembayaran 30 hari setelah invoice diterima.', 'Keterlambatan pembayaran dikenakan denda 2% per bulan dari nilai tertunggak.', 'Pembayaran ke rekening Bank Mandiri 120-001117384-1 a.n PT Indo Sukses Logistik.', 'Tarif dapat disesuaikan bila terjadi perubahan harga BBM atau tarif vendor, dengan pemberitahuan tertulis.', 'Penawaran ini berlaku sampai 31 Desember 2026.'], 1)}
<div class="q2-skg"><i>A</i>${T('Khusus Customs Clearance', 'Customs Clearance only')}</div>
${Q2.sk(en ? ['Documents must be complete and received before the vessel arrives (ETA).', 'Government fees, duties and taxes are charged at cost (at actual).', 'Red line, quarantine or other inspection costs follow the actual process.'] : ['Dokumen harus lengkap dan diterima sebelum kapal tiba (ETA).', 'Biaya pemerintah, bea dan pajak ditagihkan sesuai realisasi (at cost).', 'Biaya red line, karantina, atau pemeriksaan lain mengikuti proses sebenarnya.'], 7)}
<div class="q2-skg"><i>B</i>${T('Khusus Gudang', 'Warehouse only')}</div>
${Q2.sk(en ? ['Storage is charged per day from the day the container is received, minimum 5 days.', 'Goods are stored at the owner\'s risk; insurance is the customer\'s responsibility.', 'Goods may be released only after outstanding invoices are settled.'] : ['Storage dihitung per hari sejak kontainer diterima, minimum 5 hari.', 'Barang disimpan atas risiko pemilik; asuransi menjadi tanggung jawab customer.', 'Barang dikeluarkan setelah tagihan yang jatuh tempo dilunasi.'], 10)}
<div class="q2-skg"><i>C</i>${T('Khusus Trucking Trailer', 'Trailer Trucking only')}</div>
${Q2.sk(en ? ['Orders must be submitted at least one day before pick-up (D-1).', 'Detention charge for overtime at loading/unloading: 50% / 75% / 100% of the trip rate according to the delay.', 'Cancellation on the day of pick-up is charged Rp1,000,000.'] : ['Order disampaikan paling lambat H-1 sebelum pengambilan.', 'Biaya inap (detention) 50% / 75% / 100% dari tarif trip sesuai lama keterlambatan bongkar-muat.', 'Pembatalan pada hari H dikenakan biaya Rp1.000.000.'], 13)}`;
  const hT = `<p class="isl-p" style="margin-top:12px">${T('Demikian penawaran ini kami sampaikan dan berlaku sampai 31 Desember 2026. Atas perhatian dan kepercayaan Bapak/Ibu, kami ucapkan terima kasih.', 'We hope this quotation meets your needs. It is valid until 31 December 2026. Thank you for your trust and consideration.')}</p>${Q2.ttd({ en })}`;
  return [h1, hA + hB, hC + hS + hT];
};
Q2.daftar({ id: 'project', grup: 'project', nama: 'Quotation Project', ket: 'Clearance → Gudang → Trucking dalam satu penawaran', status: 'baru',
  catatan: 'Halaman 1 memuat alur dan ringkasan estimasi per kontainer, lalu rincian tarif per tahap (A Clearance, B Gudang, C Trucking), dan ditutup S&K Umum + Khusus per lini dengan penomoran berlanjut.',
  halaman: Q2.halaman(bangun(false), { perihal: 'Penawaran Jasa Logistik Project Impor', nomor: '—' }),
  halamanEn: Q2.halaman(bangun(true), { en: true, perihal: 'Integrated Logistics Project Quotation', nomor: '—' }) });
}
