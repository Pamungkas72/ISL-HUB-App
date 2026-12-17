// Pemantau galat Sentry (project isl-hub). Kunci DSN publik, aman di repo. Mati di localhost/file agar uji tidak mengirim galat.
(function () {
  var h = location.hostname;
  if (!h || h === "localhost" || h === "127.0.0.1" || window.__TANPA_SENTRY) return;
  window.sentryOnLoad = function () {
    var publik = /^\/(d|p|j|b)\//.test(location.pathname); // halaman tautan berbagi: token di URL tidak boleh terkirim
    var samar = function (u) { return String(u || "").replace(/\/(d|p|j|b)\/[A-Za-z0-9_-]+/g, "/$1/***").replace(/([?&]t=)[^&#]+/g, "$1***"); };
    Sentry.init({ environment: "produksi", sendDefaultPii: false, tracesSampleRate: publik ? 0 : 0.1, replaysSessionSampleRate: 0, replaysOnErrorSampleRate: publik ? 0 : 0.2,
      beforeSend: function (ev) { if (ev.request) ev.request.url = samar(ev.request.url); return ev; },
      beforeSendTransaction: function (ev) { ev.transaction = samar(ev.transaction); if (ev.request) ev.request.url = samar(ev.request.url); return ev; }, // nama transaksi pageload = path bertoken
      beforeBreadcrumb: function (b) { if (b.data) { if (b.data.url) b.data.url = samar(b.data.url); if (b.data.from) b.data.from = samar(b.data.from); if (b.data.to) b.data.to = samar(b.data.to); } return b; } });
  };
  var s = document.createElement("script");
  s.src = "https://js-de.sentry-cdn.com/70c2a5450d6b8a557446e4ab9ffe6fea.min.js";
  s.crossOrigin = "anonymous";
  document.head.appendChild(s);
})();
