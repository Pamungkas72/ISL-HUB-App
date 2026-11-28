// Pemantau galat Sentry (project isl-hub). Kunci DSN publik, aman di repo. Mati di localhost/file agar uji tidak mengirim galat.
(function () {
  var h = location.hostname;
  if (!h || h === "localhost" || h === "127.0.0.1" || window.__TANPA_SENTRY) return;
  window.sentryOnLoad = function () {
    Sentry.init({ environment: "produksi", sendDefaultPii: false, tracesSampleRate: 0.1, replaysSessionSampleRate: 0, replaysOnErrorSampleRate: 0.2 });
  };
  var s = document.createElement("script");
  s.src = "https://js-de.sentry-cdn.com/70c2a5450d6b8a557446e4ab9ffe6fea.min.js";
  s.crossOrigin = "anonymous";
  document.head.appendChild(s);
})();
