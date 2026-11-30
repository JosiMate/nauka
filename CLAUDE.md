# Nauka z projektów — instrukcja dla Claude

To repozytorium to osobista baza lekcji Józefa Woziwody. Po większej pracy nad
którymś z jego projektów (LessonFlow, NotesFlow, MojeFinanse, inne) dopisz tu
lekcję: co zrobiliście, dlaczego tak, jakie były alternatywy i jak to przećwiczyć.
Strona: https://josimate.github.io/nauka/ (MkDocs Material, GitHub Pages).

## Kiedy dodać lekcję

- Po pracy, która wprowadziła coś nowego do nauczenia: nowy mechanizm, API,
  wzorzec, decyzję z alternatywami, nietrywialny błąd i jego przyczynę.
- Nie dla literówek, podbicia wersji ani zmian czysto kosmetycznych.
  Wtedy wystarczy jedno zdanie w czacie.
- Jedna sesja = zwykle jedna lekcja. Jeśli tematy są zupełnie różne, dwie.

## Jak dodać lekcję

1. Skopiuj `szablony/lekcja.md` do `docs/<projekt>/RRRR-MM-DD-krotki-slug.md`
   (katalogi: `lessonflow`, `notesflow`, `mojefinanse`, `inne`; nowy projekt =
   nowy katalog z `index.md` i `.nav.yml` jak w pozostałych + wpis w `docs/.nav.yml`
   i karta na `docs/index.md`).
2. Wypełnij wszystkie sekcje. Zasady treści:
   - po polsku, prosto, bez żargonu bez wyjaśnienia;
   - kod przed/po: krótkie, prawdziwe fragmenty z commitów (nie zmyślaj API);
     jeśli fragment jest uproszczony, napisz to;
   - „Dlaczego tak”: zawsze przynajmniej jedna odrzucona alternatywa i powód;
   - quiz: 4–6 pytań, każde z wyjaśnieniem; sprawdzaj zrozumienie, nie pamięć nazw;
   - fiszki: 4–8, jedna myśl na fiszkę;
   - ćwiczenia z kodem: 2–3 interaktywne zadania (`zadanie-kod`), które
     strona sama sprawdza — od łatwego do trudniejszego; każde z 2 podpowiedziami
     i wzorcowym rozwiązaniem. Rozwiązanie MUSI przechodzić własne sprawdzenia
     (sprawdź w przeglądarce albo przynajmniej przejdź reguły ręcznie);
   - ćwiczenia w projekcie: 3, wykonalne w prawdziwym repo.
3. Dopisz linię na górze listy w `docs/<projekt>/index.md`, pod komentarzem
   `<!-- LEKCJE … -->`, w formacie:
   `- **RRRR-MM-DD** — [Tytuł](RRRR-MM-DD-slug.md) · tagi`
4. Sprawdź budowę: `pip install -r requirements.txt && mkdocs build --strict`.
5. Commit: `lekcja(<projekt>): <tytuł>`. Wypchnij na `main` — workflow sam opublikuje stronę.
6. W odpowiedzi w czacie podaj adres lekcji:
   `https://josimate.github.io/nauka/<projekt>/RRRR-MM-DD-slug/`.

Jeśli w sesji nie masz dostępu do tego repo, napisz lekcję według szablonu
i daj ją jako plik `.md` z informacją, do którego katalogu ją wrzucić.

## Telefon

Józef uczy się głównie na smartfonie (strona jest instalowana jako aplikacja
i działa offline). Dlatego: krótkie akapity, fiszki i pytania mieszczące się
na ekranie, kod startowy w zadaniach z liniami do ok. 50 znaków, tabele
najwyżej 3–4 kolumny. Po zmianie JS/CSS sprawdź widok w emulacji telefonu.

## Czego tu nie wolno

Repo jest **publiczne**. Żadnych haseł, kluczy, tokenów, adresów e-mail,
danych uczniów ani prawdziwych nazwisk. Dane w przykładach — fikcyjne.

## Elementy interaktywne

- Quiz: `<div class="quiz" markdown="0"><textarea hidden>[…]</textarea></div>`,
  pola `pytanie`, `opcje`, `poprawna` (indeks od 0), `wyjasnienie`.
- Fiszki: `<div class="fiszki" markdown="0"><textarea hidden>[…]</textarea></div>`,
  pola `przod`, `tyl`.
- Zadanie z kodem: `<div class="zadanie-kod" markdown="0">` z polami
  `<textarea hidden data-pole="opis|start|testy|rozwiazanie">`. Kod w polach
  piszesz normalnie (nowe linie, `<`, `>`); unikaj tylko `&` i `</textarea>`.
  `opis` to JSON: `tytul`, `jezyk`, `polecenie` (`kod` w backtickach),
  `podpowiedzi` (lista), opcjonalnie `sprawdzenia` i `dozwolone`.
  Wybór `jezyk`:
  - `xml` — układy, manifesty, opisy widżetów: sprawdza składnię XML,
    `dozwolone` (lista nazw elementów) i `sprawdzenia`;
  - `kotlin` — logika w czystym Kotlinie (bez Androida!): edytor Kotlin
    Playground, testy JUnit 4 w polu `testy` (`import org.junit.Assert.*`,
    `import org.junit.Test`, klasa z `@Test fun`); kompiluje serwer JetBrains;
  - `python` — kod uruchamiany w przeglądarce (Pyodide); w polu `testy`
    funkcje `test_*` z `assert` i czytelnym komunikatem;
  - `tekst` — tylko `sprawdzenia` (np. fragment Kotlina z Androidem, którego
    nie da się uruchomić poza projektem).
  `sprawdzenia`: lista `{ "opis": "…", "zawiera": "regex" }` albo
  `{ "opis": "…", "nie_zawiera": "regex" }`, opcjonalnie `"flagi"` (domyślnie `ms`).
  W JSON-ie ukośnik w regexie piszesz podwójnie (`\\s`), cudzysłów jako `\"`.
  Reguły pisz tak, żeby przepuszczały różne poprawne rozwiązania
  (kolejność atrybutów, spacje), a nie tylko wzorcowe.
- Dane quizu i fiszek trzymaj w `<textarea hidden>`, nie w `<script>` —
  nawigacja Materiala gubi atrybut `type` skryptów.
- JSON musi być poprawny (cudzysłowy proste `"`, w tekście używaj „…” albo `\"`).
- Postęp zapisuj wyłącznie przez `window.NaukaMagazyn` (`magazyn.js`), nigdy
  bezpośrednio w `localStorage` — inaczej nie będzie synchronizowany.
  Serwer synchronizacji: `apps-script/Kod.gs` (reguła scalania musi być
  taka sama jak w `magazyn.js`).
- Strona „Do powtórki” zbiera błędne odpowiedzi i fiszki „Jeszcze nie” sama —
  nie trzeba jej edytować.
