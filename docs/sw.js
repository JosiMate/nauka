/* Service worker: strona działa bez internetu.
 * - wszystko najpierw z sieci (zawsze świeża wersja), przy braku sieci — kopia z pamięci;
 * - po instalacji w tle zapisuje wszystkie strony z sitemap.xml, więc lekcje
 *   otwierają się offline, nawet jeśli nie były wcześniej oglądane.
 * Zewnętrzne serwisy (Pyodide, Kotlin Playground) wymagają internetu.
 */
const WERSJA = "nauka-v1";
const BAZA = new URL("./", self.location).href;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(WERSJA).then((c) => c.addAll([BAZA, BAZA + "powtorki/"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== WERSJA) await caches.delete(k);
    await self.clients.claim();
    zapiszWszystko();
  })());
});

async function zapiszWszystko() {
  try {
    const r = await fetch(BAZA + "sitemap.xml", { cache: "no-store" });
    const xml = await r.text();
    const adresy = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
      .map((m) => m[1].trim())
      .filter((u) => u.startsWith(BAZA)); // adresy z site_url w mkdocs.yml
    const c = await caches.open(WERSJA);
    for (const u of adresy) { try { await c.add(u); } catch (e) { /* pojedyncza strona — pomijamy */ } }
  } catch (e) { /* bez sieci — spróbujemy przy następnej aktywacji */ }
}

self.addEventListener("message", (e) => { if (e.data === "zapisz-wszystko") zapiszWszystko(); });

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || !req.url.startsWith(BAZA)) return;
  // Wszystko „najpierw sieć”: po aktualizacji strony nie ma mieszanki starego
  // JS z nowym HTML-em. Pamięć jest tylko zapasem na brak internetu.
  e.respondWith((async () => {
    try {
      const r = await fetch(req);
      if (r.ok) (await caches.open(WERSJA)).put(req, r.clone());
      return r;
    } catch (err) {
      const z = await caches.match(req, { ignoreSearch: true });
      if (z) return z;
      const html = req.mode === "navigate" || new URL(req.url).pathname.endsWith("/");
      if (html) {
        return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">' +
          '<body style="font-family:sans-serif;padding:2em;background:#1e2129;color:#eee">' +
          '<h1>Brak internetu</h1><p>Tej strony nie ma jeszcze w pamięci telefonu.</p>' +
          '<p><a style="color:#4db6ac" href="' + BAZA + '">Wróć na stronę główną</a></p>',
          { headers: { "Content-Type": "text/html; charset=utf-8" } });
      }
      return Response.error();
    }
  })());
});
