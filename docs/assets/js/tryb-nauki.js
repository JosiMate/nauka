/* Tryb nauki: jedna karta na cały ekran — wygodny na telefonie.
 *
 *   NaukaTryb.start(karty, { tytul, onUmiem(k), onNie(k) })
 *   karta: { przod, tyl, dodatek? }
 *
 * Dotknięcie karty ją odwraca. „Umiem” (albo przesunięcie w prawo) zdejmuje
 * kartę z sesji, „Jeszcze nie” (przesunięcie w lewo) odkłada ją na koniec
 * kolejki — wróci jeszcze w tej sesji.
 */
(function () {
  "use strict";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function start(karty, opcje) {
    if (!karty.length) return;
    opcje = opcje || {};
    const kolejka = karty.slice();
    const wszystkich = karty.length;
    let umiem = 0, odwrocona = false;

    const el = document.createElement("div");
    el.className = "tn-ekran";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.innerHTML = `
      <div class="tn-gora">
        <span class="tn-tytul">${esc(opcje.tytul || "Nauka")}</span>
        <span class="tn-licznik"></span>
        <button type="button" class="tn-zamknij" aria-label="Zakończ">✕</button>
      </div>
      <div class="tn-pasek"><div class="tn-postep"></div></div>
      <button type="button" class="tn-karta" aria-live="polite"></button>
      <p class="tn-wskazowka">Dotknij karty, żeby zobaczyć odpowiedź</p>
      <div class="tn-dol">
        <button type="button" class="tn-nie">↺ Jeszcze nie</button>
        <button type="button" class="tn-tak">✓ Umiem</button>
      </div>`;
    document.body.appendChild(el);
    document.documentElement.classList.add("tn-otwarty");
    const $ = (s) => el.querySelector(s);
    const karta = $(".tn-karta");

    function rysuj() {
      $(".tn-postep").style.width = (100 * umiem / wszystkich) + "%";
      if (!kolejka.length) {
        $(".tn-licznik").textContent = "";
        karta.classList.remove("tn-odwrocona");
        karta.innerHTML = `<span class="tn-koniec">Koniec 🎉</span><span class="tn-podsum">Umiesz ${umiem} z ${wszystkich}.</span>`;
        $(".tn-wskazowka").textContent = "";
        $(".tn-dol").innerHTML = `<button type="button" class="tn-tak tn-wyjdz">Zamknij</button>`;
        $(".tn-wyjdz").addEventListener("click", zamknij);
        return;
      }
      const k = kolejka[0];
      odwrocona = false;
      karta.classList.remove("tn-odwrocona");
      $(".tn-licznik").textContent = `umiesz ${umiem}/${wszystkich}`;
      karta.innerHTML = `<span class="tn-przod">${esc(k.przod)}</span>` +
        `<span class="tn-tyl">${esc(k.tyl)}${k.dodatek ? `<small>${esc(k.dodatek)}</small>` : ""}</span>`;
      $(".tn-wskazowka").textContent = "Dotknij karty, żeby zobaczyć odpowiedź";
    }
    function obroc() {
      if (!kolejka.length) return;
      odwrocona = !odwrocona;
      karta.classList.toggle("tn-odwrocona", odwrocona);
      $(".tn-wskazowka").textContent = odwrocona ? "Umiesz? Wybierz poniżej albo przesuń kartę" : "Dotknij karty, żeby zobaczyć odpowiedź";
    }
    function tak() {
      if (!kolejka.length) return;
      const k = kolejka.shift(); umiem++;
      if (opcje.onUmiem) opcje.onUmiem(k);
      rysuj();
    }
    function nie() {
      if (!kolejka.length) return;
      const k = kolejka.shift(); kolejka.push(k);
      if (opcje.onNie) opcje.onNie(k);
      rysuj();
    }
    function zamknij() {
      el.remove();
      document.documentElement.classList.remove("tn-otwarty");
      document.removeEventListener("keydown", klawisze);
      if (opcje.onKoniec) opcje.onKoniec();
    }
    function klawisze(e) {
      if (e.key === "Escape") zamknij();
      else if (e.key === " " || e.key === "Enter") { e.preventDefault(); obroc(); }
      else if (e.key === "ArrowRight") tak();
      else if (e.key === "ArrowLeft") nie();
    }

    karta.addEventListener("click", obroc);
    $(".tn-tak").addEventListener("click", tak);
    $(".tn-nie").addEventListener("click", nie);
    $(".tn-zamknij").addEventListener("click", zamknij);
    document.addEventListener("keydown", klawisze);

    // Przesuwanie palcem: w prawo = umiem, w lewo = jeszcze nie.
    let x0 = null;
    karta.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    karta.addEventListener("touchmove", (e) => {
      if (x0 === null) return;
      karta.style.transform = `translateX(${e.touches[0].clientX - x0}px) rotate(${(e.touches[0].clientX - x0) / 30}deg)`;
    }, { passive: true });
    karta.addEventListener("touchend", (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      x0 = null;
      karta.style.transform = "";
      if (Math.abs(dx) > 80) { e.preventDefault(); dx > 0 ? tak() : nie(); }
    });

    rysuj();
    karta.focus();
  }

  window.NaukaTryb = { start };
})();
