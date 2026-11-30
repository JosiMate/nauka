/* Synchronizacja postępu przez Twój skrypt Google Apps Script.
 *
 * Adres wdrożenia i hasło są zapisane tylko w tej przeglądarce (strona
 * „Ustawienia”), nigdy w repozytorium. Jedno zapytanie robi wszystko:
 * wysyłamy cały lokalny stan, skrypt scala go z zapisanym i odsyła wynik,
 * który scalamy u siebie (reguła: nowszy rekord wygrywa — magazyn.js).
 *
 * Kiedy: przy otwarciu strony, kilka sekund po każdej zmianie, po powrocie
 * do sieci i po powrocie do karty/aplikacji.
 *
 * Apps Script nie obsługuje zapytań „preflight” (OPTIONS), więc wysyłamy
 * POST z Content-Type: text/plain — taki nie wymaga preflightu.
 */
(function () {
  "use strict";

  const KLUCZ = "nauka.sync.v1";
  const M = window.NaukaMagazyn;
  const sluchacze = [];
  let trwa = false, ponow = false, zegar = null;

  const ustawienia = () => { try { return JSON.parse(localStorage.getItem(KLUCZ)) || {}; } catch (e) { return {}; } };
  const zapiszUst = (u) => { try { localStorage.setItem(KLUCZ, JSON.stringify(u)); } catch (e) { /* */ } };
  const powiadom = () => sluchacze.forEach((fn) => { try { fn(ustawienia()); } catch (e) { /* */ } });
  const wlaczona = () => { const u = ustawienia(); return !!(u.url && u.haslo); };

  function status(zmiana) { zapiszUst(Object.assign(ustawienia(), zmiana)); powiadom(); }

  async function wyslij(akcja) {
    const u = ustawienia();
    const r = await fetch(u.url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ haslo: u.haslo, akcja, dane: akcja === "scal" ? M.surowe() : undefined }),
      redirect: "follow"
    });
    if (!r.ok) throw new Error("Serwer odpowiedział " + r.status);
    let odp;
    try { odp = await r.json(); } catch (e) { throw new Error("Odpowiedź nie jest JSON-em — sprawdź adres wdrożenia (…/exec)."); }
    if (!odp.ok) throw new Error(odp.blad || "Nieznany błąd skryptu");
    return odp;
  }

  async function synchronizuj() {
    if (!wlaczona()) return { pominieto: true };
    if (!navigator.onLine) { status({ stan: "offline" }); return { pominieto: true }; }
    if (trwa) { ponow = true; return { pominieto: true }; }
    trwa = true;
    status({ stan: "trwa" });
    try {
      const odp = await wyslij("scal");
      const zmiana = M.scal(odp.dane || {});
      status({ stan: "ok", ostatnia: Date.now(), blad: "" });
      return { ok: true, zmiana };
    } catch (e) {
      status({ stan: "blad", blad: e.message || String(e) });
      return { ok: false, blad: e.message };
    } finally {
      trwa = false;
      if (ponow) { ponow = false; zaplanuj(1000); }
    }
  }

  function zaplanuj(ms) {
    if (!wlaczona()) return;
    clearTimeout(zegar);
    zegar = setTimeout(() => { zegar = null; synchronizuj(); }, ms);
  }

  M.naZmiane((zrodlo) => { if (zrodlo === "lokalnie") zaplanuj(4000); });
  window.addEventListener("online", () => zaplanuj(500));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") zaplanuj(500); });
  // Przy zamknięciu karty spróbuj jeszcze wysłać zaległe zmiany.
  window.addEventListener("pagehide", () => {
    if (!wlaczona() || !zegar) return;
    const u = ustawienia();
    try {
      navigator.sendBeacon(u.url, new Blob([JSON.stringify({ haslo: u.haslo, akcja: "scal", dane: M.surowe() })],
        { type: "text/plain;charset=utf-8" }));
    } catch (e) { /* */ }
  });

  let pierwsza = false;
  function start() {
    if (pierwsza) return;
    pierwsza = true;
    zaplanuj(800);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();

  window.NaukaSync = {
    ustawienia, wlaczona, synchronizuj,
    polacz: async (url, haslo) => {
      zapiszUst(Object.assign(ustawienia(), { url: url.trim(), haslo: haslo.trim(), stan: "", blad: "" }));
      const t = await wyslij("test").catch((e) => ({ ok: false, blad: e.message }));
      if (!t.ok) { status({ stan: "blad", blad: t.blad }); return t; }
      return synchronizuj();
    },
    rozlacz: () => { zapiszUst({}); powiadom(); },
    naStatus: (fn) => sluchacze.push(fn)
  };
})();
