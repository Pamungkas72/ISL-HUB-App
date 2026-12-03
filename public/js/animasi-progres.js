// Animasi global indikator persen/progres: saat tampilan dibuka, bilah, cincin, dan angka "N%" bergerak dari 0 ke nilai akhir tanpa mengubah penggambarnya.
// Indikator baru: tambahkan ke INDIKATOR, atau beri atribut data-animasi-persen pada elemennya.
(() => {
  // [selektor, jenis ('lebar' = style.width %, 'var' = custom property --p, 'auto' = lebar/--p/SVG sendiri), lingkup teks angka ('self', selektor induk, atau null)]
  const INDIKATOR = [
    ['.mr-pf-skor__bar > i', 'lebar', '.mr-pf-skor'], // bilah kelengkapan customer/vendor/lokasi
    ['.mr-m-bar > i', 'lebar', '.mr-m-vr__b'], // kelengkapan vendor di daftar Master Rate (HP)
    ['.cu-mini', 'var', 'self'], // cincin kecil kelengkapan customer
    ['.lg-ring', 'var', null], // cincin kelengkapan dokumen Legal
    ['.bd-bar > i', 'lebar', null], // dashboard (target, omzet, tepat waktu)
    ['.dj-bar > i', 'lebar', null], // Daily Job: status job
    ['.dj-vol__b > i', 'lebar', null], // Daily Job: volume Performa
    ['.lp-hbar__r > div > i', 'lebar', null], // Laporan: bar horizontal laba/alasan
    ['.qt-lr-bar > div', 'lebar', null], // Quotation: progres isi modal
    ['.qt-rg-komp > span', 'lebar', null], // Quotation: komposisi status
    ['.pf-bartarget > i', 'lebar', null], // profil sales: capaian target
    ['.nt-bar > i', 'lebar', null], // Pengaturan notifikasi: pemakaian
    ['.mrh-prog__b > i', 'lebar', null], // Master Rute: progres hitung jarak
    ['[data-animasi-persen]', 'auto', 'self'], // opt-in generik
  ];
  const KLIK = '[role=tab],[role=button],.mr-tab,.mr-m-tab,[data-tab],[data-aksi="tab"],[data-lg-tab],[data-ujt="tab"],[data-bd-per],[data-cu="buka"],[data-lg-pt],[data-lg-kontrak],[data-lg-mom],[data-nav],nav a,a[href]'; // klik yang membuka tampilan
  const DURASI = 800, JENDELA_KLIK = 700, JENDELA_MUAT = 3000, MAKS = 60, MARGIN = 200;
  const SEL = INDIKATOR.map(i => i[0]).join(',');
  const sudah = new WeakSet(), aktif = new Set();
  let jendela = performance.now() + JENDELA_MUAT;

  // Mati bila gerak dikurangi, atau di tes otomatis (kecuali window.__animasiUji).
  const boleh = () => !(matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.webdriver && window.__animasiUji !== true));
  const ease = t => 1 - Math.pow(1 - t, 3);

  // Satu butir = satu nilai yang digerakkan: baca() nilai kini, tulis(f) untuk fraksi 0..1, akhir() nilai asli.
  const butirLebar = el => { const a = el.style.width; if (!/%$/.test(a) || !parseFloat(a)) return []; const n = parseFloat(a); return [{ baca: () => el.style.width, tulis: f => { el.style.width = (n * f).toFixed(2) + '%'; }, akhir: () => { el.style.width = a; } }]; };
  const butirVar = el => { const a = el.style.getPropertyValue('--p'), m = /^\s*(-?[\d.]+)(%?)\s*$/.exec(a); if (!m || !parseFloat(m[1])) return []; const n = parseFloat(m[1]); return [{ baca: () => el.style.getPropertyValue('--p'), tulis: f => el.style.setProperty('--p', (n * f).toFixed(2) + m[2]), akhir: () => el.style.setProperty('--p', a) }]; };
  // SVG: dasharray "N sisa" tumbuh dari 0, atau dashoffset turun dari panjang dasharray.
  const butirSvg = el => {
    if (!/^(circle|path|rect|ellipse)$/i.test(el.tagName)) return [];
    const ambil = p => el.style.getPropertyValue(p) || el.getAttribute(p) || '', taruh = (p, v) => { if (el.style.getPropertyValue(p)) el.style.setProperty(p, v); else el.setAttribute(p, v); };
    const da = ambil('stroke-dasharray').trim().split(/[\s,]+/).filter(Boolean), asli = ambil('stroke-dasharray'), off = ambil('stroke-dashoffset'), L = parseFloat(da[0]);
    if (!L) return [];
    const baca = () => ambil('stroke-dasharray') + '|' + ambil('stroke-dashoffset');
    if (da.length > 1) return [{ baca, tulis: f => taruh('stroke-dasharray', [(L * f).toFixed(2), ...da.slice(1)].join(' ')), akhir: () => taruh('stroke-dasharray', asli) }];
    const o = parseFloat(off) || 0;
    return [{ baca, tulis: f => taruh('stroke-dashoffset', (L - (L - o) * f).toFixed(2)), akhir: () => taruh('stroke-dashoffset', off) }];
  };
  // Angka teks: "N%" pertama di lingkup (atau teks yang hanya angka) dihitung naik.
  const butirTeks = (el, skop) => {
    const akar = skop === 'self' ? el : skop ? el.closest(skop) : null; if (!akar) return [];
    const w = document.createTreeWalker(akar, NodeFilter.SHOW_TEXT); let tn;
    while ((tn = w.nextNode())) {
      const a = tn.nodeValue, re = /\d+(?=\s*%)/.test(a) ? /\d+(?=\s*%)/ : /^\s*\d+\s*$/.test(a) ? /\d+/ : null; if (!re) continue;
      const n = +re.exec(a)[0]; if (!n) return [];
      return [{ baca: () => tn.nodeValue, tulis: f => { tn.nodeValue = a.replace(re, Math.round(n * f)); }, akhir: () => { tn.nodeValue = a; } }];
    }
    return [];
  };
  const butirDari = el => {
    const c = INDIKATOR.find(i => el.matches(i[0])); if (!c) return [];
    const [, jenis, skop] = c, b = [];
    if (jenis === 'lebar' || jenis === 'auto') b.push(...butirLebar(el));
    if (jenis === 'var' || jenis === 'auto') b.push(...butirVar(el));
    if (jenis === 'auto') b.push(...butirSvg(el));
    return b.length ? b.concat(butirTeks(el, skop)) : [];
  };

  const selesai = a => { if (!aktif.delete(a)) return; a.butir.forEach(b => { if (!b.putus) b.akhir(); }); a.el.style.transition = a.trans; };
  const jalan = ts => {
    aktif.forEach(a => {
      if (a.mulai == null) a.mulai = ts;
      const t = Math.min(1, (ts - a.mulai) / DURASI);
      if (t >= 1 || !a.el.isConnected) return selesai(a);
      const f = ease(t);
      a.butir.forEach(b => { if (b.putus) return; if (b.baca() !== b.terakhir) { b.putus = true; return; } b.tulis(f); b.terakhir = b.baca(); }); // nilai diubah pihak lain: lepas
    });
    if (aktif.size) requestAnimationFrame(jalan);
  };

  // Kumpulan elemen baru: baca posisi dulu (satu kali), lalu tulis nilai awal 0 sebelum cat pertama supaya tidak berkedip.
  const proses = daftar => {
    if (!boleh()) return;
    const calon = daftar.filter(el => !sudah.has(el) && el.isConnected); calon.forEach(el => sudah.add(el));
    const t = innerHeight, lihat = calon.map(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > -MARGIN && r.top < t + MARGIN; });
    let n = aktif.size;
    calon.forEach((el, i) => {
      if (!lihat[i] || n >= MAKS) return;
      const butir = butirDari(el); if (!butir.length) return;
      const a = { el, butir, trans: el.style.transition }; el.style.transition = 'none';
      butir.forEach(b => { b.tulis(0); b.terakhir = b.baca(); });
      aktif.add(a); n++; setTimeout(() => selesai(a), DURASI + 400); // jaring pengaman bila rAF tertahan (tab tersembunyi)
    });
    if (aktif.size) requestAnimationFrame(jalan);
  };

  const buka = ms => { jendela = Math.max(jendela, performance.now() + ms); };
  const amati = () => {
    new MutationObserver(rek => {
      if (performance.now() > jendela) return; // di luar jendela tampilan dibuka: render ulang biasa langsung tampil penuh
      const k = [];
      rek.forEach(r => {
        if (r.type === 'attributes') { if (r.target.matches && r.target.matches(SEL)) k.push(r.target); return; }
        r.addedNodes.forEach(n => { if (n.nodeType !== 1) return; if (n.matches(SEL)) k.push(n); n.querySelectorAll(SEL).forEach(x => k.push(x)); });
      });
      if (k.length) proses(k);
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
    document.addEventListener('click', e => { if (e.target.closest && e.target.closest(KLIK)) buka(JENDELA_KLIK); }, true);
    addEventListener('hashchange', () => buka(JENDELA_KLIK));
    addEventListener('popstate', () => buka(JENDELA_KLIK));
    proses([...document.querySelectorAll(SEL)]); // indikator yang sudah ada saat skrip jalan
  };
  if (document.body) amati(); else document.addEventListener('DOMContentLoaded', amati);
})();
