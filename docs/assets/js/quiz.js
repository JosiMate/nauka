/* Quiz z natychmiastową informacją zwrotną.
 *
 * W Markdownie:
 *
 *     <div class="quiz" markdown="0">
 *     <script type="application/json">
 *     [
 *       { "pytanie": "…", "opcje": ["a", "b", "c"], "poprawna": 1, "wyjasnienie": "…" }
 *     ]
 *     </script>
 *     </div>
 *
 * Wyniki zostają tylko w przeglądarce (localStorage). Pytanie z błędną
 * odpowiedzią trafia na stronę „Do powtórki”; poprawna odpowiedź je stamtąd zdejmuje.
 */
(function () {
  "use strict";

  const KLUCZ = "nauka.powtorki.v1";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function czytaj() {
    try { return JSON.parse(localStorage.getItem(KLUCZ)) || {}; } catch (e) { return {}; }
  }
  function zapisz(dane) {
    try { localStorage.setItem(KLUCZ, JSON.stringify(dane)); } catch (e) { /* tryb prywatny */ }
  }
  function oznacz(id, wpis) {
    const dane = czytaj();
    if (wpis) dane[id] = wpis; else delete dane[id];
    zapisz(dane);
  }

  // Dane elementu: <textarea hidden> (zalecane — znaki < i > w kodzie nie są
  // traktowane jak znaczniki), <template> albo <script type="application/json">.
  // Uwaga: navigation.instant Materiala odtwarza znaczniki <script> BEZ atrybutu
  // type, więc po przejściu między stronami script z JSON-em znika — dlatego
  // szukamy też „gołego” skryptu, a w Markdownie używamy <textarea>.
  function dane(host) {
    const a = host.querySelector(":scope > textarea");
    if (a) return a.value;
    const t = host.querySelector(":scope > template");
    if (t) return t.content.textContent;
    const s = host.querySelector(":scope > script");
    if (s) return s.textContent;
    throw new Error("brak danych");
  }
  const P0 = { dane };

  function zbuduj(host) {
    if (host.dataset.gotowy) return;
    host.dataset.gotowy = "1";
    let pytania;
    try {
      pytania = JSON.parse(P0.dane(host));
    } catch (e) {
      host.innerHTML = "<p><strong>Błąd w danych quizu.</strong></p>";
      return;
    }
    const strona = location.pathname;
    const tytul = (document.querySelector("article h1") || {}).textContent || document.title;
    let wynik = 0, odpowiedziane = 0;

    const lista = document.createElement("ol");
    lista.className = "qz-lista";
    const licznik = document.createElement("p");
    licznik.className = "qz-wynik";

    pytania.forEach((q, nr) => {
      const id = "quiz|" + strona + "|" + nr;
      const li = document.createElement("li");
      li.className = "qz-pytanie";
      li.innerHTML = `<p class="qz-tresc">${esc(q.pytanie)}</p>` +
        `<div class="qz-opcje">${q.opcje.map((o, i) =>
          `<button type="button" class="qz-opcja" data-i="${i}">${esc(o)}</button>`).join("")}</div>` +
        `<div class="qz-wyjasnienie" hidden></div>`;
      li.querySelectorAll(".qz-opcja").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (li.dataset.zrobione) return;
          li.dataset.zrobione = "1";
          const i = Number(btn.dataset.i);
          const dobrze = i === q.poprawna;
          odpowiedziane++;
          if (dobrze) wynik++;
          li.querySelectorAll(".qz-opcja").forEach((b) => {
            b.disabled = true;
            if (Number(b.dataset.i) === q.poprawna) b.classList.add("qz-dobrze");
          });
          if (!dobrze) btn.classList.add("qz-zle");
          const w = li.querySelector(".qz-wyjasnienie");
          w.hidden = false;
          w.innerHTML = `<strong>${dobrze ? "Dobrze." : "Nie tym razem."}</strong> ${esc(q.wyjasnienie)}`;
          oznacz(id, dobrze ? null : {
            typ: "quiz", pytanie: q.pytanie, odpowiedz: q.opcje[q.poprawna],
            wyjasnienie: q.wyjasnienie, strona, tytul, kiedy: Date.now()
          });
          licznik.textContent = `Wynik: ${wynik} / ${odpowiedziane}` +
            (odpowiedziane === pytania.length ? " — koniec quizu." : "");
          if (odpowiedziane === pytania.length) reset.hidden = false;
        });
      });
      lista.appendChild(li);
    });

    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "md-button qz-reset";
    reset.textContent = "Rozwiąż jeszcze raz";
    reset.hidden = true;
    reset.addEventListener("click", () => {
      host.dataset.gotowy = "";
      host.querySelectorAll(".qz-lista, .qz-wynik, .qz-reset").forEach((e) => e.remove());
      zbuduj(host);
    });

    host.append(lista, licznik, reset);
  }

  function start() { document.querySelectorAll(".quiz").forEach(zbuduj); }
  // navigation.instant podmienia stronę bez przeładowania — document$ to strumień Materiala.
  if (window.document$) window.document$.subscribe(start);
  else document.addEventListener("DOMContentLoaded", start);

  window.NaukaPowtorki = { KLUCZ, czytaj, zapisz, oznacz, esc, dane };
})();
