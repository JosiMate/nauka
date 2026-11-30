/* Strona „Do powtórki”: element <div id="powtorki"></div> wypełnia się
 * pytaniami z quizów, na które padła zła odpowiedź, i fiszkami oznaczonymi
 * „Jeszcze nie” — ze wszystkich lekcji, najstarsze najpierw.
 */
(function () {
  "use strict";

  function zbuduj() {
    const host = document.getElementById("powtorki");
    const P = window.NaukaPowtorki;
    if (!host || !P) return;
    const wpisy = Object.entries(P.czytaj()).sort((a, b) => a[1].kiedy - b[1].kiedy);
    if (!wpisy.length) {
      host.innerHTML = `<p class="pw-pusto">Nic do powtórki. Rozwiąż quiz albo przejrzyj fiszki w którejś lekcji — to, czego jeszcze nie umiesz, pojawi się tutaj.</p>`;
      return;
    }
    host.innerHTML = `<p class="pw-ile">Do powtórki: <strong>${wpisy.length}</strong></p>` +
      `<button type="button" class="md-button md-button--primary pw-start">Powtarzaj po kolei</button>`;
    host.querySelector(".pw-start").addEventListener("click", () => {
      window.NaukaTryb.start(wpisy.map(([id, w]) => ({
        id, przod: w.pytanie, tyl: w.odpowiedz, dodatek: w.wyjasnienie || ("z lekcji: " + w.tytul)
      })), {
        tytul: "Powtórka",
        onUmiem: (k) => P.oznacz(k.id, null),
        onKoniec: zbuduj
      });
    });
    const lista = document.createElement("div");
    lista.className = "pw-lista";
    wpisy.forEach(([id, w]) => {
      const el = document.createElement("details");
      el.className = "pw-wpis";
      const dni = Math.floor((Date.now() - w.kiedy) / 86400000);
      el.innerHTML =
        `<summary><span class="pw-typ">${w.typ === "quiz" ? "Quiz" : "Fiszka"}</span> ${P.esc(w.pytanie)}</summary>` +
        `<p><strong>Odpowiedź:</strong> ${P.esc(w.odpowiedz)}</p>` +
        (w.wyjasnienie ? `<p>${P.esc(w.wyjasnienie)}</p>` : "") +
        `<p class="pw-meta">Z lekcji: <a href="${P.esc(w.strona)}">${P.esc(w.tytul)}</a> · dodane ${dni === 0 ? "dziś" : dni + " dni temu"}</p>` +
        `<button type="button" class="md-button pw-umiem">Już umiem — usuń</button>`;
      el.querySelector(".pw-umiem").addEventListener("click", () => { P.oznacz(id, null); zbuduj(); });
      lista.appendChild(el);
    });
    host.appendChild(lista);
  }

  // Po synchronizacji z innym urządzeniem lista może się zmienić.
  if (window.NaukaMagazyn) window.NaukaMagazyn.naZmiane((z) => { if (z === "zdalnie") zbuduj(); });
  if (window.document$) window.document$.subscribe(zbuduj);
  else document.addEventListener("DOMContentLoaded", zbuduj);
})();
