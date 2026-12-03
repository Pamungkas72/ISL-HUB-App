// Bahasa tampilan per akun (id | en). Mode en menerjemahkan teks UI Indonesia memakai kamus i18n-en.js; mode id tidak mengubah apa pun.
// Dimuat di semua halaman setelah tema.js, sebelum skrip aplikasi. Pilihan: pengaturanPribadi.bahasa di profil akun, di-cache di localStorage supaya halaman langsung benar.
// Lewati area dengan data-no-i18n (pratinjau dokumen punya bahasa sendiri) dan teks yang tidak ada di kamus (data pengguna).
(function () {
  var K = "isl-bahasa", KU = "isl-bahasa-uid", sah = function (v) { return v === "id" || v === "en"; };
  function lokal() { try { var v = localStorage.getItem(K); return sah(v) ? v : ""; } catch (e) { return ""; } }
  function bawaan() { return /^en/i.test(navigator.language || "") ? "en" : "id"; }
  var lang = lokal() || bawaan();
  function simpanLokal(v, uid) { try { localStorage.setItem(K, v); if (uid) localStorage.setItem(KU, uid); } catch (e) { /* abaikan */ } }
  function muatUlang() { location.reload(); }

  /* Profil dimuat belakangan oleh auth.js: samakan dengan pilihan akun (satu kali muat ulang bila beda). */
  function selaras(p) {
    var b = p.pengaturanPribadi && p.pengaturanPribadi.bahasa, u = ""; try { u = localStorage.getItem(KU) || ""; } catch (e) { /* abaikan */ }
    if (sah(b)) { if (b !== lang) { simpanLokal(b, p.uid); muatUlang(); } else if (u !== p.uid) simpanLokal(b, p.uid); return; }
    if (u && p.uid && u !== p.uid) { try { localStorage.removeItem(K); localStorage.removeItem(KU); } catch (e) { /* abaikan */ } if (bawaan() !== lang) muatUlang(); } // akun lain di perangkat ini: ikut bahasa browser
  }
  var n = 0, pantau = setInterval(function () { var p = window.__ISL_PROFIL; if (p && p.uid) { clearInterval(pantau); selaras(p); } else if (++n > 200) clearInterval(pantau); }, 300);

  window.ISLBahasa = {
    baca: function () { return lang; },
    set: async function (kode) {
      if (!sah(kode)) return;
      var p = window.__ISL_PROFIL; simpanLokal(kode, p && p.uid);
      if (p && window.__islSimpanProfil) { // akun tanpa izin menulis profil tetap memakai cache perangkat
        var sel = Object.assign({}, p.pengaturanPribadi, { bahasa: kode });
        try { await Promise.race([window.__islSimpanProfil({ pengaturanPribadi: sel }), new Promise(function (r) { setTimeout(r, 3000); })]); p.pengaturanPribadi = sel; } catch (e) { /* abaikan */ }
      }
      muatUlang();
    },
  };
  if (lang !== "en") return;

  document.documentElement.lang = "en";
  var js = document.currentScript && document.currentScript.src;
  document.write('<script src="' + (js ? js.replace(/i18n\.js(\?.*)?$/, "i18n-en.js") : "js/i18n-en.js") + '"><\/script>');

  window.ISLBahasa._mulai = function (D) {
    var kamus = D.k, pola = D.p, cache = Object.create(null);
    var ATTR = ["placeholder", "title", "aria-label", "data-tip"], LEWATI = "[data-no-i18n],script,style,textarea,noscript,[contenteditable=''],[contenteditable='true'],.isl-host,.isl-page,[style*='left:-1'],[style*='left: -1']"; // terakhir: wadah PDF di luar layar (html2canvas)
    var T = new WeakMap(), A = new WeakMap(); // hasil terakhir per node / per elemen (cegah terjemah ganda dan putaran tanpa henti)

    var TGL = /\b(\d{1,2}) (Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Agt|Sep|Okt|Nov|Des)[a-z]* (\d{4})\b/g, BLN = { Jan: "Jan", Feb: "Feb", Mar: "Mar", Apr: "Apr", Mei: "May", Jun: "Jun", Jul: "Jul", Agu: "Aug", Agt: "Aug", Sep: "Sep", Okt: "Oct", Nov: "Nov", Des: "Dec" };
    function tr(s) { // s sudah dirapikan; null bila tidak ada terjemahan
      var c = cache[s]; if (c !== undefined) return c;
      var o = kamus[s], tg = o === undefined && s.match(TGL); // tanggal Indonesia jadi "@" di kunci, lalu ditulis "3 Dec 2026"
      if (tg) { var r0 = tr(s.replace(TGL, "@")), u0 = 0; if (r0 !== null) o = r0.replace(/@/g, function () { var m = /(\d{1,2}) (\w{3})\w* (\d{4})/.exec(tg[u0++] || ""); return m ? m[1] + " " + BLN[m[2]] + " " + m[3] : "@"; }); }
      var ang = o === undefined && s.match(/\d+(?:[.,]\d+)*/g); // kunci berangka: tiap angka jadi "#", "§" = akhiran jamak s dan "¤" = y/ies menurut angka pertama
      if (ang) { var kn = kamus[s.replace(/\d+(?:[.,]\d+)*/g, "#")]; if (kn !== undefined) { var u = 0; o = kn.replace(/#/g, function () { return ang[u++] || ""; }).replace(/§/g, parseFloat(ang[0]) === 1 ? "" : "s").replace(/¤/g, parseFloat(ang[0]) === 1 ? "y" : "ies"); } }
      if (o === undefined) for (var i = 0; i < pola.length; i++) { var m = pola[i][0].exec(s); if (m) { var r = typeof pola[i][1] === "function" ? pola[i][1](m, tr) : s.replace(pola[i][0], pola[i][1]); if (r != null) { o = r; break; } } }
      if (o === undefined && window.__i18nCatat) window.__i18nCatat.add(s); // hanya diisi oleh uji (tests/asap/uji-i18n.js)
      return (cache[s] = o === undefined ? null : o);
    }
    function ubah(v) { // pertahankan spasi tepi
      var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(v), t = tr(m[2].replace(/\s+/g, " "));
      if (t === null && m[2].indexOf("\n") > 0) { // judul bergaris banyak (mis. 3 kandidat harga): terjemahkan per baris
        var ada = false, h = m[2].split("\n").map(function (b) { var q = b.replace(/\s+/g, " ").trim(), x = q ? tr(q) : null; if (x !== null) ada = true; return x === null ? b : x; });
        return ada ? m[1] + h.join("\n") + m[3] : v;
      }
      return t === null ? v : m[1] + t + m[3];
    }
    function teks(nd) {
      var v = nd.nodeValue; if (T.get(nd) === v || !/\S/.test(v)) return;
      var h = ubah(v); if (h !== v) nd.nodeValue = h; T.set(nd, h);
    }
    function atribut(el) {
      var s = A.get(el); if (!s) A.set(el, (s = {}));
      var d = ATTR.slice(); if (el.tagName === "INPUT" && /^(button|submit|reset)$/i.test(el.type)) d.push("value");
      for (var i = 0; i < d.length; i++) {
        var a = d[i], v = el.getAttribute(a); if (v === null || s[a] === v) continue;
        var h = ubah(v); if (h !== v) el.setAttribute(a, h); s[a] = h;
      }
    }
    function pindai(akar) {
      if (akar.nodeType === 3) { if (!akar.parentElement || !akar.parentElement.closest(LEWATI)) teks(akar); return; }
      if (akar.nodeType !== 1 || akar.closest(LEWATI)) return;
      var w = document.createTreeWalker(akar, 5, { acceptNode: function (x) { return x.nodeType === 1 && x.matches(LEWATI) ? 2 : 1; } }), x = akar;
      do { if (x.nodeType === 3) teks(x); else atribut(x); } while ((x = w.nextNode()));
    }
    var obs = new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.type === "childList") { for (var j = 0; j < m.addedNodes.length; j++) pindai(m.addedNodes[j]); }
        else if (m.type === "characterData") pindai(m.target);
        else if (m.target.nodeType === 1 && !m.target.closest(LEWATI)) atribut(m.target);
      }
      obs.takeRecords(); // buang catatan perubahan buatan sendiri
    });
    obs.observe(document.documentElement, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTR.concat("value") });
    pindai(document.documentElement);
    document.addEventListener("DOMContentLoaded", function () { pindai(document.documentElement); });
    window.ISLBahasa.terjemah = function (s) { return ubah(String(s)); };
  };
})();
