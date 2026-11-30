/* Wspólny zapis postępu (localStorage) przygotowany do synchronizacji.
 *
 * Dane: { <kolekcja>: { <id>: { v: wartość, t: czas_ms } | { usun: 1, t } } }
 * Kolekcje: "powtorki" (pytania i fiszki do powtórki), "zadania" (szkic,
 * zaliczenie). Usunięcie zostawia „nagrobek” z czasem — dzięki temu przy
 * scalaniu z innym urządzeniem usunięty wpis nie wraca. Przy scalaniu dla
 * każdego id wygrywa rekord z późniejszym czasem.
 *
 *   NaukaMagazyn.pobierz("powtorki")      → { id: wartość } (bez usuniętych)
 *   NaukaMagazyn.ustaw("zadania", id, v)  → v = null usuwa
 *   NaukaMagazyn.surowe() / scal(obce) / naZmiane(fn)
 */
(function () {
  "use strict";

  const KLUCZ = "nauka.dane.v2";
  const sluchacze = [];

  function wczytaj() {
    try { return JSON.parse(localStorage.getItem(KLUCZ)) || {}; } catch (e) { return {}; }
  }
  function zapisz(d) {
    try { localStorage.setItem(KLUCZ, JSON.stringify(d)); } catch (e) { /* tryb prywatny / brak miejsca */ }
  }

  // Jednorazowe przeniesienie danych z pierwszej wersji (osobne klucze, bez czasów).
  (function migruj() {
    let d = null;
    try {
      if (localStorage.getItem(KLUCZ)) return;
      d = {};
      const stare = { powtorki: "nauka.powtorki.v1", zadania: "nauka.zadania.v1" };
      for (const [kol, klucz] of Object.entries(stare)) {
        const s = JSON.parse(localStorage.getItem(klucz) || "{}");
        d[kol] = {};
        for (const [id, v] of Object.entries(s)) d[kol][id] = { v, t: (v && v.kiedy) || Date.now() };
      }
      zapisz(d);
    } catch (e) { /* brak dostępu do localStorage */ }
  })();

  function pobierz(kol) {
    const wynik = {};
    for (const [id, r] of Object.entries(wczytaj()[kol] || {})) if (!r.usun) wynik[id] = r.v;
    return wynik;
  }

  function ustaw(kol, id, v) {
    const d = wczytaj();
    d[kol] = d[kol] || {};
    const teraz = Math.max(Date.now(), ((d[kol][id] || {}).t || 0) + 1);
    d[kol][id] = (v === null || v === undefined) ? { usun: 1, t: teraz } : { v, t: teraz };
    zapisz(d);
    sluchacze.forEach((fn) => { try { fn("lokalnie"); } catch (e) { /* */ } });
  }

  // Ta sama reguła jest w skrypcie Apps Script (Kod.gs) — zmieniaj obie naraz.
  function scalDane(a, b) {
    const w = JSON.parse(JSON.stringify(a || {}));
    for (const [kol, rek] of Object.entries(b || {})) {
      w[kol] = w[kol] || {};
      for (const [id, r] of Object.entries(rek || {})) {
        if (!r || typeof r.t !== "number") continue;
        if (!w[kol][id] || r.t > w[kol][id].t) w[kol][id] = r;
      }
    }
    return w;
  }

  // Zwraca true, jeśli obce dane coś zmieniły lokalnie.
  function scal(obce) {
    const przed = JSON.stringify(wczytaj());
    const po = scalDane(wczytaj(), obce);
    const zmiana = JSON.stringify(po) !== przed;
    if (zmiana) {
      zapisz(po);
      sluchacze.forEach((fn) => { try { fn("zdalnie"); } catch (e) { /* */ } });
    }
    return zmiana;
  }

  window.NaukaMagazyn = {
    pobierz, ustaw, scal, scalDane,
    surowe: wczytaj,
    zastap: (d) => { zapisz(d); sluchacze.forEach((fn) => fn("zdalnie")); },
    naZmiane: (fn) => sluchacze.push(fn)
  };
})();
