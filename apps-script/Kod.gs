/**
 * Nauka z projektów — synchronizacja postępu (Google Apps Script).
 *
 * Jak wdrożyć: zobacz apps-script/README.md.
 *
 * Gdzie są dane: we „Właściwościach skryptu” tego projektu (Ustawienia
 * projektu → Właściwości skryptu). Każdy wpis to osobna właściwość
 * „kolekcja|id” → {"v":…, "t":czas} albo {"usun":1, "t":czas}.
 * Dzięki temu skrypt nie potrzebuje dostępu do Twojego Dysku ani Gmaila.
 * Limity Google: 9 KB na wpis, 500 KB na cały projekt.
 *
 * Hasło: właściwość skryptu HASLO (ustawiasz ręcznie, nie w kodzie).
 */

function doGet() {
  return json_({ ok: true, info: 'Nauka — synchronizacja działa. Użyj POST.' });
}

function doPost(e) {
  var zad;
  try {
    zad = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, blad: 'Niepoprawne zapytanie' });
  }
  var props = PropertiesService.getScriptProperties();
  var haslo = props.getProperty('HASLO');
  if (!haslo) return json_({ ok: false, blad: 'Brak właściwości HASLO w ustawieniach skryptu' });
  if (zad.haslo !== haslo) return json_({ ok: false, blad: 'Złe hasło' });

  if (zad.akcja === 'test') return json_({ ok: true, info: 'Połączenie i hasło poprawne' });
  if (zad.akcja !== 'scal') return json_({ ok: false, blad: 'Nieznana akcja' });

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var wszystko = props.getProperties();
    var zapisane = {};
    Object.keys(wszystko).forEach(function (k) {
      var i = k.indexOf('|');
      if (i < 0) return; // np. HASLO
      var kol = k.slice(0, i), id = k.slice(i + 1);
      try {
        (zapisane[kol] = zapisane[kol] || {})[id] = JSON.parse(wszystko[k]);
      } catch (err) { /* uszkodzony wpis — pomijamy */ }
    });

    // Ta sama reguła co w magazyn.js: dla każdego id wygrywa nowszy rekord.
    var doZapisu = {};
    var przyszle = zad.dane || {};
    Object.keys(przyszle).forEach(function (kol) {
      var rek = przyszle[kol] || {};
      Object.keys(rek).forEach(function (id) {
        var r = rek[id];
        if (!r || typeof r.t !== 'number') return;
        var stary = (zapisane[kol] || {})[id];
        if (!stary || r.t > stary.t) {
          var tekst = JSON.stringify(r);
          if (tekst.length > 8500) return; // limit Google: 9 KB na wpis
          (zapisane[kol] = zapisane[kol] || {})[id] = r;
          doZapisu[kol + '|' + id] = tekst;
        }
      });
    });
    if (Object.keys(doZapisu).length) props.setProperties(doZapisu, false);

    return json_({ ok: true, dane: zapisane, czas: Date.now() });
  } finally {
    lock.releaseLock();
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
