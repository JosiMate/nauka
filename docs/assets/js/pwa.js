/* Rejestruje service worker (praca offline, instalacja na ekranie głównym). */
(function () {
  "use strict";
  // Poproś o trwałe przechowywanie — Safari bez tego może skasować dane
  // strony nieodwiedzanej przez 7 dni (aplikacji z ekranu głównego to nie dotyczy).
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if (!("serviceWorker" in navigator)) return;
  const manifest = document.querySelector('link[rel="manifest"]');
  if (!manifest) return;
  const baza = new URL("./", manifest.href).href;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(baza + "sw.js", { scope: baza }).catch(() => { /* np. tryb prywatny */ });
  });
})();
