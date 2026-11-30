/* Rejestruje service worker (praca offline, instalacja na ekranie głównym). */
(function () {
  "use strict";
  if (!("serviceWorker" in navigator)) return;
  const manifest = document.querySelector('link[rel="manifest"]');
  if (!manifest) return;
  const baza = new URL("./", manifest.href).href;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(baza + "sw.js", { scope: baza }).catch(() => { /* np. tryb prywatny */ });
  });
})();
