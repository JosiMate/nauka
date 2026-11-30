/* Zadania z kodem, sprawdzane w przeglądarce.
 *
 * W Markdownie (każde pole to osobny <textarea hidden>, więc kod piszesz
 * normalnie, z nowymi liniami i znakami < >):
 *
 *     <div class="zadanie-kod" markdown="0">
 *     <textarea hidden data-pole="opis">
 *     { "tytul": "…", "jezyk": "xml", "polecenie": "…",
 *       "sprawdzenia": [ { "opis": "…", "zawiera": "regex" },
 *                        { "opis": "…", "nie_zawiera": "regex" } ],
 *       "dozwolone": ["LinearLayout", "TextView"],
 *       "podpowiedzi": ["…", "…"] }
 *     </textarea>
 *     <textarea hidden data-pole="start">kod startowy</textarea>
 *     <textarea hidden data-pole="testy">testy (python / kotlin)</textarea>
 *     <textarea hidden data-pole="rozwiazanie">wzorcowe rozwiązanie</textarea>
 *     </div>
 *
 * Języki:
 *   xml     — sprawdza poprawność składni XML, dozwolone elementy i reguły.
 *   tekst   — tylko reguły (np. statyczne sprawdzenie fragmentu Kotlina).
 *   python  — uruchamia kod w przeglądarce (Pyodide z CDN, ładowany przy
 *             pierwszym „Sprawdź”), potem funkcje test_* z pola „testy”.
 *   kotlin  — edytor Kotlin Playground (JetBrains); kod jest kompilowany na
 *             serwerze JetBrains i sprawdzany testami JUnit z pola „testy”.
 *
 * Postęp i szkic rozwiązania zapisuje magazyn.js (i synchronizuje, jeśli włączone).
 */
(function () {
  "use strict";

  const PYODIDE = window.NAUKA_PYODIDE || "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
  const KOTLIN_PLAYGROUND = window.NAUKA_KOTLIN || "https://unpkg.com/kotlin-playground@1";

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Zapis przez NaukaMagazyn (magazyn.js) — synchronizowany między urządzeniami.
  // Szkic dłuższy niż 7000 znaków nie jest wysyłany (limit wpisu w Apps Script).
  const czytaj = () => window.NaukaMagazyn.pobierz("zadania");
  const zapiszStan = (id, zmiana) => {
    const nowy = Object.assign({}, czytaj()[id], zmiana);
    if (nowy.szkic && nowy.szkic.length > 7000) nowy.szkic = nowy.szkic.slice(0, 7000);
    window.NaukaMagazyn.ustaw("zadania", id, nowy);
  };
  // Pierwsza i ostatnia pusta linia z <textarea> to artefakt zapisu w Markdownie.
  const pole = (host, nazwa) => {
    const t = host.querySelector(`:scope > textarea[data-pole="${nazwa}"]`);
    return t ? t.value.replace(/^\s*\n/, "").replace(/\n\s*$/, "") : "";
  };

  /* ---------- ładowanie bibliotek na żądanie ---------- */
  const skrypty = {};
  function wczytaj(src) {
    if (!skrypty[src]) {
      skrypty[src] = new Promise((ok, blad) => {
        const s = document.createElement("script");
        s.src = src;
        s.onload = ok;
        s.onerror = () => blad(new Error("Nie udało się pobrać: " + src));
        document.head.appendChild(s);
      });
    }
    return skrypty[src];
  }
  let pyodideObietnica = null;
  function pyodide() {
    if (!pyodideObietnica) {
      pyodideObietnica = wczytaj(PYODIDE + "pyodide.js")
        .then(() => window.loadPyodide({ indexURL: PYODIDE }));
    }
    return pyodideObietnica;
  }

  /* ---------- sprawdzanie ---------- */
  function reguly(kod, sprawdzenia) {
    return (sprawdzenia || []).map((r) => {
      const flagi = r.flagi ?? "ms";
      if (r.zawiera) return { opis: r.opis, ok: new RegExp(r.zawiera, flagi).test(kod) };
      if (r.nie_zawiera) return { opis: r.opis, ok: !new RegExp(r.nie_zawiera, flagi).test(kod) };
      return { opis: r.opis + " (błędna reguła)", ok: false };
    });
  }

  function sprawdzXml(kod, cfg) {
    const wyniki = [];
    const doc = new DOMParser().parseFromString(kod, "application/xml");
    const err = doc.querySelector("parsererror");
    if (err) {
      // Chrome/Firefox podają „line X at column Y: opis” — wyciągamy tylko to.
      const t = err.textContent || "";
      const m = t.match(/line (\d+)(?: at column |, column |:)(\d+)?:?\s*([^\n]*?)(?:Below is|$)/m);
      const info = m ? `Linia ${m[1]}${m[2] ? ", kolumna " + m[2] : ""}: ${m[3].trim()}` : t.trim().slice(0, 200);
      wyniki.push({ opis: "Poprawna składnia XML", ok: false, info });
      return wyniki; // przy złej składni reszta nie ma sensu
    }
    wyniki.push({ opis: "Poprawna składnia XML", ok: true });
    if (cfg.dozwolone) {
      const zle = [...new Set([...doc.getElementsByTagName("*")]
        .map((e) => e.localName).filter((n) => !cfg.dozwolone.includes(n)))];
      wyniki.push({
        opis: "Tylko dozwolone elementy (" + cfg.dozwolone.join(", ") + ")",
        ok: zle.length === 0,
        info: zle.length ? "Niedozwolone: " + zle.join(", ") : ""
      });
    }
    return wyniki.concat(reguly(kod, cfg.sprawdzenia));
  }

  const HARNESS = `
_wyniki = []
for _n, _f in list(globals().items()):
    if _n.startswith("test_") and callable(_f):
        try:
            _f()
            _wyniki.append((_n, True, ""))
        except AssertionError as _e:
            _wyniki.append((_n, False, str(_e) or "warunek nie jest spełniony"))
        except Exception as _e:
            _wyniki.append((_n, False, type(_e).__name__ + ": " + str(_e)))
_wyniki
`;

  async function sprawdzPython(kod, testy, cfg, wyjscie) {
    const py = await pyodide();
    let stdout = "";
    py.setStdout({ batched: (s) => { stdout += s + "\n"; } });
    py.setStderr({ batched: (s) => { stdout += s + "\n"; } });
    const ns = py.globals.get("dict")();
    const wyniki = [];
    try {
      py.runPython(kod, { globals: ns });
      wyniki.push({ opis: "Kod uruchamia się bez błędów", ok: true });
    } catch (e) {
      const ost = String(e.message || e).trim().split("\n").slice(-1)[0];
      wyniki.push({ opis: "Kod uruchamia się bez błędów", ok: false, info: ost });
      wyjscie(stdout);
      ns.destroy();
      return wyniki;
    }
    try {
      py.runPython(testy, { globals: ns });
      const lista = py.runPython(HARNESS, { globals: ns }).toJs();
      lista.forEach(([n, ok, info]) =>
        wyniki.push({ opis: n.replace(/^test_/, "").replace(/_/g, " "), ok, info }));
    } catch (e) {
      wyniki.push({ opis: "Testy", ok: false, info: String(e.message || e).trim().split("\n").slice(-1)[0] });
    }
    ns.destroy();
    wyjscie(stdout);
    return wyniki.concat(reguly(kod, cfg.sprawdzenia));
  }

  /* ---------- widok ---------- */
  function zbuduj(host, nr) {
    if (host.dataset.gotowy) return;
    host.dataset.gotowy = "1";
    let cfg;
    try { cfg = JSON.parse(pole(host, "opis")); } catch (e) {
      host.insertAdjacentHTML("beforeend", "<p><strong>Błąd w opisie zadania (JSON).</strong></p>");
      return;
    }
    const start = pole(host, "start"), testy = pole(host, "testy"), wzor = pole(host, "rozwiazanie");
    const id = location.pathname + "#" + nr;
    const stan = czytaj()[id] || {};
    const etykieta = { xml: "XML", python: "Python", kotlin: "Kotlin", tekst: "Kod" }[cfg.jezyk] || "Kod";

    const box = document.createElement("div");
    box.className = "zk-box" + (stan.zaliczone ? " zk-zaliczone" : "");
    box.innerHTML = `
      <div class="zk-naglowek"><span class="zk-jezyk">${etykieta}</span>
        <strong>${esc(cfg.tytul || "Zadanie")}</strong>
        <span class="zk-znacznik" title="Zaliczone">✓ zaliczone</span></div>
      <div class="zk-polecenie">${esc(cfg.polecenie).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\n/g, "<br>")}</div>
      <div class="zk-edytor"></div>
      <div class="zk-przyciski">
        <button type="button" class="md-button md-button--primary zk-sprawdz">Sprawdź</button>
        <button type="button" class="md-button zk-podp">Podpowiedź</button>
        <button type="button" class="md-button zk-wzor">Rozwiązanie</button>
        <button type="button" class="md-button zk-reset">Od nowa</button>
      </div>
      <div class="zk-podpowiedzi"></div>
      <ul class="zk-wyniki"></ul>
      <pre class="zk-wyjscie" hidden></pre>
      <div class="zk-rozwiazanie" hidden><p><strong>Przykładowe rozwiązanie</strong> (Twoje może się różnić i też być dobre):</p><pre><code></code></pre></div>`;
    host.appendChild(box);
    const $ = (s) => box.querySelector(s);
    const wynikiEl = $(".zk-wyniki"), wyjscieEl = $(".zk-wyjscie");
    $(".zk-rozwiazanie code").textContent = wzor;
    if (!wzor) $(".zk-wzor").hidden = true;
    const podp = cfg.podpowiedzi || [];
    if (!podp.length) $(".zk-podp").hidden = true;

    function pokaz(wyniki) {
      wynikiEl.innerHTML = wyniki.map((w) =>
        `<li class="${w.ok ? "zk-ok" : "zk-blad"}">${w.ok ? "✔" : "✘"} ${esc(w.opis)}` +
        (w.info ? `<div class="zk-info">${esc(w.info)}</div>` : "") + "</li>").join("");
      const wszystko = wyniki.length > 0 && wyniki.every((w) => w.ok);
      if (wszystko) { zapiszStan(id, { zaliczone: true }); box.classList.add("zk-zaliczone"); }
      wynikiEl.insertAdjacentHTML("beforeend", wszystko
        ? `<li class="zk-brawo">Wszystko się zgadza — zadanie zaliczone.</li>`
        : `<li class="zk-jeszcze">Popraw zaznaczone punkty i sprawdź jeszcze raz.</li>`);
    }

    let pobierzKod;
    if (cfg.jezyk === "kotlin") {
      // Kotlin Playground ma własny edytor i przycisk uruchamiania (testy JUnit).
      $(".zk-sprawdz").hidden = true;
      $(".zk-reset").hidden = true;
      const kodEl = document.createElement("code");
      kodEl.setAttribute("data-target-platform", "junit");
      kodEl.setAttribute("folded-button", "false");
      kodEl.setAttribute("none-markers", "true");
      kodEl.setAttribute("theme", document.body.getAttribute("data-md-color-scheme") === "slate" ? "darcula" : "idea");
      kodEl.textContent = stan.szkic || start;
      const zal = document.createElement("textarea");
      zal.className = "hidden-dependency";
      zal.textContent = testy;
      kodEl.appendChild(zal);
      $(".zk-edytor").appendChild(kodEl);
      $(".zk-edytor").insertAdjacentHTML("beforeend",
        `<p class="zk-uwaga">Kliknij ▶ w edytorze, żeby skompilować kod i uruchomić testy (serwer JetBrains, potrzebny internet).</p>`);
      wczytaj(KOTLIN_PLAYGROUND).then(() => {
        window.KotlinPlayground(kodEl, {
          onChange: (k) => zapiszStan(id, { szkic: k }),
          onTestPassed: () => pokaz([{ opis: "Wszystkie testy JUnit przeszły", ok: true }]),
          onTestFailed: () => pokaz([{ opis: "Część testów nie przeszła — szczegóły w konsoli pod edytorem", ok: false }])
        });
        // Przycisk ▶ pojawia się dopiero po odpowiedzi serwera JetBrains.
        setTimeout(() => {
          if (!box.querySelector(".run-button")) {
            $(".zk-uwaga").textContent = "Nie udało się połączyć z serwerem Kotlina (JetBrains), więc nie można uruchomić testów. " +
              "Sprawdź połączenie i odśwież stronę albo porównaj swój kod z rozwiązaniem.";
          }
        }, 12000);
      }).catch((e) => pokaz([{ opis: "Nie udało się wczytać edytora Kotlina", ok: false, info: e.message }]));
    } else {
      const ta = document.createElement("textarea");
      ta.className = "zk-kod";
      ta.spellcheck = false;
      ta.value = stan.szkic ?? start;
      const dopasuj = () => { ta.rows = Math.max(6, ta.value.split("\n").length + 1); };
      dopasuj();
      ta.addEventListener("input", () => { dopasuj(); zapiszStan(id, { szkic: ta.value }); });
      ta.addEventListener("keydown", (e) => {
        if (e.key === "Tab" && !e.shiftKey) {
          e.preventDefault();
          const a = ta.selectionStart;
          ta.setRangeText("    ", a, ta.selectionEnd, "end");
          ta.dispatchEvent(new Event("input"));
        }
      });
      $(".zk-edytor").appendChild(ta);
      pobierzKod = () => ta.value;
      $(".zk-reset").addEventListener("click", () => {
        ta.value = start; dopasuj(); zapiszStan(id, { szkic: start });
        wynikiEl.innerHTML = ""; wyjscieEl.hidden = true;
      });
      $(".zk-sprawdz").addEventListener("click", async () => {
        const kod = pobierzKod();
        const btn = $(".zk-sprawdz");
        if (cfg.jezyk === "python") {
          btn.disabled = true;
          btn.textContent = "Uruchamiam…";
          wynikiEl.innerHTML = `<li>Ładuję Pythona w przeglądarce (za pierwszym razem kilka sekund)…</li>`;
          try {
            pokaz(await sprawdzPython(kod, testy, cfg, (out) => {
              wyjscieEl.hidden = !out.trim();
              wyjscieEl.textContent = out;
            }));
          } catch (e) {
            pokaz([{ opis: "Nie udało się uruchomić Pythona", ok: false, info: e.message }]);
          }
          btn.disabled = false;
          btn.textContent = "Sprawdź";
        } else if (cfg.jezyk === "xml") {
          pokaz(sprawdzXml(kod, cfg));
        } else {
          pokaz(reguly(kod, cfg.sprawdzenia));
        }
      });
    }

    let ilePodp = 0;
    $(".zk-podp").addEventListener("click", () => {
      if (ilePodp >= podp.length) return;
      $(".zk-podpowiedzi").insertAdjacentHTML("beforeend",
        `<p class="zk-podpowiedz"><strong>Podpowiedź ${ilePodp + 1}/${podp.length}:</strong> ${esc(podp[ilePodp]).replace(/`([^`]+)`/g, "<code>$1</code>")}</p>`);
      ilePodp++;
      if (ilePodp >= podp.length) $(".zk-podp").disabled = true;
    });
    // Rozwiązanie przed zaliczeniem wymaga drugiego kliknięcia — bez okien dialogowych.
    let potwierdz = false;
    $(".zk-wzor").addEventListener("click", () => {
      const r = $(".zk-rozwiazanie"), b = $(".zk-wzor");
      if (r.hidden && !box.classList.contains("zk-zaliczone") && !potwierdz) {
        potwierdz = true;
        b.textContent = "Na pewno? Kliknij jeszcze raz";
        return;
      }
      potwierdz = false;
      r.hidden = !r.hidden;
      b.textContent = r.hidden ? "Rozwiązanie" : "Ukryj rozwiązanie";
    });
  }

  function start() { document.querySelectorAll(".zadanie-kod").forEach(zbuduj); }
  if (window.document$) window.document$.subscribe(start);
  else document.addEventListener("DOMContentLoaded", start);
})();
