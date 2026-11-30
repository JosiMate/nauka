/* Strona „Ustawienia”: <div id="ustawienia-sync"></div> — formularz
 * synchronizacji z Apps Script oraz eksport/import postępu do pliku.
 */
(function () {
  "use strict";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function ile() {
    const p = Object.keys(window.NaukaMagazyn.pobierz("powtorki")).length;
    const z = Object.values(window.NaukaMagazyn.pobierz("zadania")).filter((v) => v && v.zaliczone).length;
    return `${p} do powtórki · ${z} zaliczonych zadań`;
  }

  function opisStanu(u) {
    if (!u.url) return "Synchronizacja wyłączona — postęp jest tylko na tym urządzeniu.";
    const kiedy = u.ostatnia ? new Date(u.ostatnia).toLocaleString("pl-PL") : "jeszcze nie";
    return ({
      trwa: "⏳ Synchronizuję…",
      ok: `✅ Zsynchronizowano: ${kiedy}`,
      offline: `📴 Brak internetu — zsynchronizuję po powrocie sieci (ostatnio: ${kiedy}).`,
      blad: `⚠️ Błąd: ${esc(u.blad)}`
    })[u.stan] || `Połączono (ostatnia synchronizacja: ${kiedy}).`;
  }

  function zbuduj() {
    const host = document.getElementById("ustawienia-sync");
    if (!host || host.dataset.gotowy || !window.NaukaSync) return;
    host.dataset.gotowy = "1";
    const S = window.NaukaSync;
    host.innerHTML = `
      <div class="us-blok">
        <p class="us-stan"></p>
        <p class="us-ile"></p>
        <form class="us-form" autocomplete="off">
          <label>Adres skryptu (kończy się na <code>/exec</code>)
            <input type="url" name="url" placeholder="https://script.google.com/macros/s/…/exec" required></label>
          <label>Hasło synchronizacji
            <input type="password" name="haslo" required></label>
          <div class="us-przyciski">
            <button type="submit" class="md-button md-button--primary">Połącz</button>
          </div>
        </form>
        <div class="us-polaczono us-przyciski" hidden>
          <button type="button" class="md-button md-button--primary us-teraz">Synchronizuj teraz</button>
          <button type="button" class="md-button us-rozlacz">Odłącz to urządzenie</button>
        </div>
      </div>
      <h2>Kopia w pliku</h2>
      <p>Zapas niezależny od synchronizacji: zapisz postęp do pliku i wczytaj go na innym urządzeniu. Wczytanie <strong>scala</strong> dane (nowsze wpisy wygrywają), niczego nie kasuje.</p>
      <div class="us-przyciski">
        <button type="button" class="md-button us-eksport">Zapisz postęp do pliku</button>
        <label class="md-button us-import-et">Wczytaj z pliku<input type="file" accept="application/json,.json" class="us-import" hidden></label>
      </div>
      <p class="us-komunikat"></p>`;
    const $ = (s) => host.querySelector(s);

    function odswiez() {
      const u = S.ustawienia();
      $(".us-stan").innerHTML = opisStanu(u);
      $(".us-ile").textContent = "Na tym urządzeniu: " + ile();
      const jest = !!(u.url && u.haslo);
      $(".us-form").hidden = jest;
      $(".us-polaczono").hidden = !jest;
    }
    S.naStatus(odswiez);
    window.NaukaMagazyn.naZmiane(odswiez);
    odswiez();

    $(".us-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      $(".us-stan").textContent = "⏳ Łączę…";
      const w = await S.polacz(f.url.value, f.haslo.value);
      if (w && w.ok === false) { S.rozlacz(); $(".us-stan").innerHTML = `⚠️ Nie udało się połączyć: ${esc(w.blad)}`; }
    });
    $(".us-teraz").addEventListener("click", () => S.synchronizuj());
    $(".us-rozlacz").addEventListener("click", () => { S.rozlacz(); odswiez(); });

    $(".us-eksport").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify({ nauka: 2, dane: window.NaukaMagazyn.surowe() }, null, 1)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "nauka-postep-" + new Date().toISOString().slice(0, 10) + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    $(".us-import").addEventListener("change", async (e) => {
      const plik = e.target.files[0];
      if (!plik) return;
      try {
        const j = JSON.parse(await plik.text());
        if (!j || j.nauka !== 2 || typeof j.dane !== "object") throw new Error("To nie jest plik postępu z tej strony.");
        const zmiana = window.NaukaMagazyn.scal(j.dane);
        $(".us-komunikat").textContent = zmiana ? "✅ Wczytano i scalono postęp." : "Nic nowego w pliku — postęp bez zmian.";
        if (zmiana && S.wlaczona()) S.synchronizuj();
      } catch (err) {
        $(".us-komunikat").textContent = "⚠️ " + err.message;
      }
      e.target.value = "";
      odswiez();
    });
  }

  if (window.document$) window.document$.subscribe(zbuduj);
  else document.addEventListener("DOMContentLoaded", zbuduj);
})();
