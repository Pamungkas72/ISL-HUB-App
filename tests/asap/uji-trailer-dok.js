// Uji regresi PDF Trailer: baris dengan keterangan (kelompok 2 baris tak terpecah) di batas halaman tidak boleh membuat render gagal ("Maximum call stack"), dan nominal tidak keluar kolom.
// Jalankan: NODE_PATH=<folder node_modules berisi playwright> node tests/asap/uji-trailer-dok.js
const { execFileSync } = require('child_process'); const fs = require('fs'); const os = require('os'); const path = require('path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trl-')), isi = path.join(dir, 'isi.js');
fs.writeFileSync(isi, `const R = (rute, h20, h40, bnt, ket) => ({ g: 'g' + rute + bnt, rute, h20, h40, bnt, hd: 'tronton', ket });
s.off = {}; s.rows[0] = [R('Cakung, Jakarta Timur', 1350000, 1700000, '', ''), R('Cikarang, Bekasi', 1900000, 2350000, '', ''), R('Cibitung, Bekasi', 1600000, 2000000, '', ''), R('Cibitung, Bekasi', 1850000, 2300000, 'Flatbed', ''), R('Cibitung, Bekasi', 2250000, 2700000, 'Lowbed', ''), R('Cileungsi, Bogor', 2100000, 2600000, '', '')];
s.rows[1] = [R('Depo Marunda → Tanjung Priok', 750000, 950000, '', ''), R('Depo Cakung → Tanjung Priok', 900000, 1150000, '', ''), R('Tanjung Priok → Depo Cikarang', 1450000, 1800000, '', '')];
s.rows[2] = [R('Jakarta → Surabaya', 9500000, 11500000, '', 'include solar dan tol'), R('Jakarta → Semarang', 6800000, 8300000, '', 'include solar dan tol'), R('Jakarta → Medan', 14500000, 17500000, '', 'via Tol Trans Sumatera, include solar dan tol')];`);
let gagal = 0;
for (const en of ['', 'en']) {
  try { const o = execFileSync('node', [path.join(__dirname, '..', '..', 'docs', 'kesepakatan', 'prototipe', 'alat', 'render-app.js'), 'trucking_trailer', isi, path.join(dir, 'h' + en), ...(en ? [en] : [])], { encoding: 'utf8' }); const n = +(/halaman (\d+)/.exec(o) || [])[1]; if (!(n >= 2) || /galat|Error/i.test(o.replace('tanpa galat JS', ''))) { gagal++; console.log('GAGAL', en || 'id', o); } }
  catch (e) { gagal++; console.log('GAGAL render', en || 'id', String(e.stderr || e.message).split('\n').slice(0, 4).join(' | ')); }
}
console.log(gagal ? 'BERMASALAH: PDF Trailer dengan keterangan rute' : 'PDF Trailer dengan keterangan rute dan sasis tersusun (ID dan EN).');
process.exit(gagal ? 1 : 0);
