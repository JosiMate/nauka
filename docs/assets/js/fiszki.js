/* Fiszki do odwracania.
 *
 * W Markdownie:
 *
 *     <div class="fiszki" markdown="0">
 *     <script type="application/json">
 *     [ { "przod": "pytanie", "tyl": "odpowiedź" } ]
 *     </script>
 *     </div>
 *
 * Klik na kartę ją odwraca. „Jeszcze nie” odkłada fiszkę na stronę
 * „Do powtórki”, „Umiem” ją stamtąd zdejmuje. Wymaga quiz.js (wspólny zapis).
 */
(function () {
  "use strict";

  function zbuduj(host) {
    if (host.dataset.gotowy) return;
    const P = window.NaukaPowtorki;
    if (!P) return;
    host.dataset.gotowy = "1";
    let karty;
    try {
      karty = JSON.parse(P.dane(host));
    } catch (e) {
      host.innerHTML = "<p><strong>Błąd w danych fiszek.</strong></p>";
      return;
    }
    const strona = location.pathname;
    const tytul = (document.querySelector("article h1") || {}).textContent || document.title;
    const siatka = document.createElement("div");
    siatka.className = "fs-siatka";

    karty.forEach((k, nr) => {
      const id = "fiszka|" + strona + "|" + nr;
      const el = document.createElement("div");
      el.className = "fs-karta";
      el.innerHTML =
        `<button type="button" class="fs-obrot" aria-label="Odwróć fiszkę">` +
        `<span class="fs-przod">${P.esc(k.przod)}</span>` +
        `<span class="fs-tyl">${P.esc(k.tyl)}</span></button>` +
        `<div class="fs-akcje">` +
        `<button type="button" class="fs-nie">Jeszcze nie</button>` +
        `<button type="button" class="fs-tak">Umiem</button></div>`;
      const stan = () => {
        const jest = !!P.czytaj()[id];
        el.classList.toggle("fs-do-powtorki", jest);
      };
      el.querySelector(".fs-obrot").addEventListener("click", () => el.classList.toggle("fs-odwrocona"));
      el.querySelector(".fs-nie").addEventListener("click", () => {
        P.oznacz(id, { typ: "fiszka", pytanie: k.przod, odpowiedz: k.tyl, strona, tytul, kiedy: Date.now() });
        stan();
      });
      el.querySelector(".fs-tak").addEventListener("click", () => { P.oznacz(id, null); stan(); });
      stan();
      siatka.appendChild(el);
    });
    const ucz = document.createElement("button");
    ucz.type = "button";
    ucz.className = "md-button md-button--primary fs-ucz";
    ucz.textContent = `Ucz się po kolei (${karty.length})`;
    ucz.addEventListener("click", () => {
      window.NaukaTryb.start(karty.map((k, nr) => Object.assign({ nr }, k)), {
        tytul: "Fiszki: " + tytul,
        onNie: (k) => P.oznacz("fiszka|" + strona + "|" + k.nr,
          { typ: "fiszka", pytanie: k.przod, odpowiedz: k.tyl, strona, tytul, kiedy: Date.now() }),
        onUmiem: (k) => P.oznacz("fiszka|" + strona + "|" + k.nr, null),
        onKoniec: () => siatka.querySelectorAll(".fs-karta").forEach((el, nr) =>
          el.classList.toggle("fs-do-powtorki", !!P.czytaj()["fiszka|" + strona + "|" + nr]))
      });
    });
    host.append(ucz, siatka);
  }

  function start() { document.querySelectorAll(".fiszki").forEach(zbuduj); }
  if (window.document$) window.document$.subscribe(start);
  else document.addEventListener("DOMContentLoaded", start);
})();
