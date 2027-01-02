#!/usr/bin/env python3
"""Salin teks S&K, layanan CC, dan kamus English dari aplikasi ke prototipe form (antara penanda APP-SALIN)."""
import re, pathlib
AKAR = pathlib.Path(__file__).resolve().parents[4]
P = AKAR / 'docs/kesepakatan/prototipe/form-blok-layanan/index.html'
F = (AKAR / 'public/js/formulir-lini.js').read_text().split('\n')
C = (AKAR / 'public/js/app-core.js').read_text().split('\n')
def dari(L, awal, akhir):
    i = next(n for n, x in enumerate(L) if x.startswith(awal)); j = next(n for n, x in enumerate(L) if n > i and x.startswith(akhir))
    return '\n'.join(L[i:j])
lay = dari(F, "  layanan: [", "  judulArah").replace('  layanan: [', 'const CC_LAYANAN = [', 1).rstrip().rstrip(',') + ';'
kode = '\n'.join([
    dari(F, 'const G_SUHU', 'MESIN.gudang ='), dari(F, 'const plbSk =', 'MESIN.plb ='),
    dari(F, 'const CC_GRUP =', 'const CC_CONTOH'), lay, dari(F, 'const CUR_FF', 'function gantiCurFF'),
    dari(C, 'const DOK_EN = ', '/* bagian tabel umum')])
blok = '''/* APP-SALIN mulai (dibuat alat/salin-app-form.py, jangan diedit) */
const APP = (() => {
const num = v => typeof v === 'number' ? v : Number(String(v ?? '').replace(/\\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '')) || 0;
const ada = v => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
const angkaDok = v => Math.round(num(v)).toLocaleString('id-ID'), fmt = v => num(v).toLocaleString('id-ID'), normT = v => String(v || '').toLowerCase().trim();
const uidF = p => p + Math.random().toString(36).slice(2, 8), katalogLini = () => [], QT = () => ({}), FL = { ffMaster: () => ({ topHari }) }; let topHari = 30;
const terjemahOtomatis = () => null, tebalSpan = () => [];
let plbA = () => false; const plbAktif = (st, k) => plbA(k), v4 = () => true, plbMasa = st => num(st.masa) > 0 ? String(Math.round(num(st.masa))) : '';
''' + kode + '''
return { setTop: v => { topHari = v; }, gSk, awalG, G_SUHU, G_NT, G_NM, CC_GRUP, CC_LAYANAN, CUR_FF, TERM_FF, TERM_EKS_FF, KEMAS_FF, bawaanFF, namaFF, titikFF, blokAktifFF, tipeFF, termFF, asingFF, tagihFF, qtyFF, syaratFF, kunciFF, terjemah: terjemahTeksDok,
  plbSk: (st, aktif) => { plbA = aktif; return plbSk(st); } };
})();
/* APP-SALIN selesai */
'''
s = P.read_text()
if 'APP-SALIN mulai' in s: s = re.sub(r'/\* APP-SALIN mulai.*?APP-SALIN selesai \*/\n', lambda m: blok, s, flags=re.S)
else: s = s.replace("const GRIP = '<svg", blok + "const GRIP = '<svg", 1)
P.write_text(s)
