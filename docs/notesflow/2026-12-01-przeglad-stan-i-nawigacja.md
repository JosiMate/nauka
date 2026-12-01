---
title: "Przegląd kodu: stan i nawigacja w pierwszej wersji NotesFlow"
date: 2026-12-01
projekt: NotesFlow
commity: []
tags:
  - Kotlin
  - Compose Multiplatform
  - stan
  - nawigacja
  - przegląd kodu
---

# Przegląd kodu: stan i nawigacja w pierwszej wersji NotesFlow

!!! abstract "W skrócie"
    NotesFlow ma już listę notatek, dodawanie i edytor. Zrobiliśmy przegląd tego kodu (co jest dobrze, co nie działa i dlaczego), a potem poprawki. Najważniejszy błąd: nowa notatka zapisuje się, ale lista jej nie pokazuje. Uczysz się, jak Compose trzyma stan, jak go „podnosić” do góry i jak opisać ekrany typem, żeby kompilator pilnował nawigacji.

## Problem

Stan kodu (moduł `shared`, `commonMain`):

- `App.kt` — lista notatek, wybrana notatka i bieżący ekran (`enum class Screen`).
- `NotesScreen.kt` — lista kart i przycisk „+”.
- `AddNoteScreen.kt` — dwa pola i „Zapisz”.
- `NoteEditorScreen.kt` — edycja tytułu i treści.

Co widzi użytkownik:

1. Dodaje notatkę → wraca na listę → **nowej notatki nie ma**.
2. Otwiera notatkę do edycji → zmienia tekst → **nie ma jak wrócić** i zmiany nigdzie nie trafiają.

## Co zrobiliśmy

Najpierw przegląd, potem poprawki. Poniżej znaleziska od najważniejszych. Fragmenty „Przed” to stary kod, „Po” — kod po poprawkach (czasem skrócony).

### 1. Lokalna lista zasłania parametr (błąd)

`NotesScreen` dostaje `notes` z `App`, ale w środku tworzy **własną** zmienną o tej samej nazwie. Od tej linii `notes` oznacza sztywną listę z jedną notatką „Zakupy”.

=== "Przed"

    ```kotlin
    fun NotesScreen(notes: List<Note>, …) {
        MaterialTheme {
            val notes = listOf(
                Note(id = 1, title = "Zakupy",
                     content = "Mleko, chleb, masło")
            )
            Scaffold(…) { paddingValues ->
                LazyColumn(…) {
                    items(notes) { note -> … }
    ```

=== "Po"

    ```kotlin
    fun NotesScreen(notes: List<Note>, …) {
        Scaffold(…) { paddingValues ->
            LazyColumn(…) {
                items(notes) { note -> … }
    ```

Przy okazji znika drugi `MaterialTheme` — motyw ustawia już `App`.

### 2. Edytor nie zapisuje i nie ma powrotu (brak)

`NoteEditorScreen(note)` nie ma żadnej lambdy w stylu `onSave` ani `onBack`. Zmiany żyją tylko w polach ekranu, a `App` nie ma jak przełączyć ekranu z powrotem na listę.

### 3. `selectedNote!!` — nawigacja bez gwarancji (projekt)

Ekran to `enum`, a notatka do edycji leży osobno w `selectedNote: Note?`. Kompilator nie wie, że na ekranie `EDIT_NOTE` notatka zawsze istnieje — stąd `!!`. Lepiej, gdy ekran **niesie swoje dane**:

=== "Przed"

    ```kotlin
    var selectedNote by remember {
        mutableStateOf<Note?>(null)
    }
    var currentScreen by remember {
        mutableStateOf(Screen.NOTES)
    }
    // …
    Screen.EDIT_NOTE ->
        NoteEditorScreen(note = selectedNote!!)

    enum class Screen { NOTES, ADD_NOTE, EDIT_NOTE }
    ```

=== "Po"

    ```kotlin
    sealed interface Screen {
        data object Notes : Screen
        data object Add : Screen
        data class Edit(val note: Note) : Screen
    }

    var screen by remember {
        mutableStateOf<Screen>(Screen.Notes)
    }
    when (val s = screen) {
        Screen.Notes -> NotesScreen(
            notes,
            onNoteClick = { screen = Screen.Edit(it) },
            onAddClick = { screen = Screen.Add })
        Screen.Add -> AddNoteScreen(onSave = {
            notes = notes + it
            screen = Screen.Notes
        })
        is Screen.Edit -> NoteEditorScreen(
            s.note,
            onSave = {
                notes = saveNote(notes, it)
                screen = Screen.Notes
            })
    }
    ```

W projekcie ta funkcja nazywa się `saveNote` (plik `NoteList.kt`), w ćwiczeniu 1 napiszesz ją jako `zapisz`. Fragment wyżej jest uproszczony: w kodzie ekran dodawania dostaje tytuł i treść, a `id` nadaje `App`.

### 4. `System.currentTimeMillis()` we wspólnym kodzie (przenośność)

`AddNoteScreen` jest w `commonMain`, a używa API Javy. Kompiluje się tylko dlatego, że oba cele (Android i desktop) to JVM. Po dodaniu iOS albo wersji web ten plik przestanie się budować. W `commonMain` używaj API Kotlina (`kotlin.*`) albo przekaż generowanie `id` z zewnątrz. W projekcie `AddNoteScreen` oddaje tylko tytuł i treść, a `App` nadaje `id` funkcją `nextNoteId(notes)` (ćwiczenie 2 to ta sama funkcja).

### 5. Stan znika po obrocie ekranu (pułapka)

Wszystko jest w `remember`. Na Androidzie obrót ekranu odtwarza aktywność i `remember` zaczyna od zera — znikają wpisany tekst i dodane notatki. Na teraz pomaga `rememberSaveable` dla pól tekstowych; docelowo notatki trafią do bazy, więc lista przestanie zależeć od ekranu.

### 6. Edytor pamięta starą notatkę (pułapka na później)

```kotlin
var title by remember { mutableStateOf(note.title) }
```

`remember` bez klucza liczy wartość **raz**. Jeśli ten sam `NoteEditorScreen` dostanie inną notatkę (np. w widoku dwukolumnowym na komputerze), pola dalej pokażą poprzednią. Rozwiązanie: `remember(note.id) { … }`.

### Po poprawkach: jeden formularz

Dodawanie i edycja wyglądały prawie tak samo, więc są teraz jednym `NoteForm`. Pola trzyma `rememberSaveable(formKey)`: przeżywają obrót ekranu, a dla innej notatki (inny klucz) startują od nowa. „Zapisz” jest w pasku i jest wyłączony, gdy oba pola są puste; strzałka „←” wraca do listy.

```kotlin
var title by rememberSaveable(formKey) {
    mutableStateOf(initialTitle)
}
val canSave = title.isNotBlank() ||
    content.isNotBlank()
```

Logikę listy (`saveNote`, `nextNoteId`) sprawdza nowy test `NoteListTest` w `commonTest`.

### 7. Porządki

- `Greeting.kt`, `GreetingUtil.kt`, `Platform*.kt` i test `assertEquals(3, 1 + 2)` to resztki szablonu — można usunąć albo zostawić `Platform` jako wzór `expect`/`actual`.
- Można było zapisać pustą notatkę — teraz „Zapisz” jest wtedy wyłączony.

### Co jest dobrze

- **Stan jest w jednym miejscu** (`App`), a ekrany dostają dane i lambdy (`onNoteClick`, `onAddClick`, `onSave`). To dobry wzorzec — tylko `NotesScreen` go łamie lokalną listą.
- `Note` to `data class` z `val` — niezmienna. Dodanie robi nową listę (`notes + note`), więc Compose widzi zmianę.
- Cały interfejs jest w `shared`, a `MainActivity` i `main.kt` tylko wołają `App()`.

## Dlaczego tak

Nawigacja między ekranami:

| Rozwiązanie | Zalety | Wady | Wybrane? |
|---|---|---|---|
| `enum` + `selectedNote: Note?` | najprostsze | `!!`, stan rozrzucony | ❌ (obecne) |
| `sealed interface Screen` | kompilator pilnuje danych ekranu, zero bibliotek | brak stosu „wstecz” i animacji | ✅ na teraz |
| Biblioteka nawigacji (Navigation Compose) | stos ekranów, przycisk wstecz, głębokie linki | więcej konfiguracji przy 3 ekranach | ⏳ później |

Przy trzech ekranach biblioteka to przerost formy. `sealed interface` daje to, czego teraz brakuje: notatka do edycji nie może być `null`, a `when` musi obsłużyć każdy ekran.

## Pojęcia do zapamiętania

- **Cieniowanie (shadowing)** — lokalna zmienna o tej samej nazwie co parametr zasłania go. W `NotesScreen` lokalne `val notes` zasłoniło listę z `App`.
- **Podnoszenie stanu (state hoisting)** — stan trzyma rodzic (`App`), a ekran dostaje wartość i lambdy do zmiany. Ekran staje się prosty i łatwy do podglądu.
- **`remember` / `remember(klucz)`** — pamięta wartość między przerysowaniami; z kluczem liczy ją od nowa, gdy klucz się zmieni.
- **`rememberSaveable`** — jak `remember`, ale przeżywa odtworzenie aktywności (np. obrót).
- **`sealed interface`** — zamknięty zestaw typów; `when` po nim musi obsłużyć wszystkie przypadki, a każdy może mieć własne dane.
- **`commonMain`** — kod dla wszystkich platform; tylko API Kotlina, bez `java.*` i `android.*`.

## Typowe pułapki

- Lista „nie odświeża się” → sprawdź, czy ekran naprawdę używa parametru, a nie kopii albo lokalnej zmiennej.
- `mutableStateOf(mutableListOf())` + `add()` → Compose nie zauważy zmiany. Przypisuj nową listę albo używaj `mutableStateListOf`.
- `!!` w nawigacji → znak, że typ nie opisuje stanu. Przenieś dane do ekranu.
- Kod Javy w `commonMain` działa, dopóki wszystkie cele są na JVM — potem nagle przestaje.

## Sprawdź się

<div class="quiz" markdown="0">
<textarea hidden>
[
  {
    "pytanie": "Użytkownik dodaje notatkę, ale lista jej nie pokazuje. Dlaczego?",
    "opcje": [
      "W NotesScreen lokalne „val notes” zasłania parametr z App",
      "LazyColumn wymaga parametru key",
      "„notes + note” nie tworzy nowej listy"
    ],
    "poprawna": 0,
    "wyjasnienie": "Notatka trafia do listy w App, ale NotesScreen rysuje własną, sztywną listę o tej samej nazwie."
  },
  {
    "pytanie": "Dlaczego w App piszemy „notes = notes + note”, a nie dodajemy do listy?",
    "opcje": [
      "Bo „+” jest szybsze",
      "Compose zauważa zmianę, gdy stan dostaje nową wartość; zmiana w środku zwykłej listy jest niewidoczna",
      "Bo listy w Kotlinie nie mają metody add"
    ],
    "poprawna": 1,
    "wyjasnienie": "mutableStateOf obserwuje przypisania. Nowa lista = nowe przypisanie = przerysowanie."
  },
  {
    "pytanie": "Co daje „sealed interface Screen” z „Edit(val note: Note)” zamiast enum i selectedNote?",
    "opcje": [
      "Ładniejsze animacje przejść",
      "Kompilator gwarantuje, że ekran edycji ma notatkę — znika „!!”",
      "Automatyczny przycisk wstecz"
    ],
    "poprawna": 1,
    "wyjasnienie": "Dane jadą razem z ekranem. Nie da się utworzyć Screen.Edit bez notatki."
  },
  {
    "pytanie": "System.currentTimeMillis() w commonMain dziś się kompiluje. Kiedy przestanie?",
    "opcje": [
      "Po aktualizacji Kotlina",
      "Po dodaniu celu, który nie jest JVM, np. iOS lub web",
      "Nigdy — commonMain zawsze ma dostęp do Javy"
    ],
    "poprawna": 1,
    "wyjasnienie": "Android i desktop działają na JVM, więc API Javy jest dostępne. iOS i web go nie mają."
  },
  {
    "pytanie": "NoteEditorScreen ma „remember { mutableStateOf(note.title) }”. Co się stanie, gdy ten sam ekran dostanie inną notatkę?",
    "opcje": [
      "Pola pokażą nowy tytuł",
      "Pola zostaną ze starym tytułem",
      "Aplikacja się wyłączy"
    ],
    "poprawna": 1,
    "wyjasnienie": "remember bez klucza liczy wartość raz. remember(note.id) liczy od nowa dla innej notatki."
  },
  {
    "pytanie": "Na Androidzie po obrocie ekranu znikają dodane notatki. Co jest główną przyczyną?",
    "opcje": [
      "Aktywność jest odtwarzana, a remember zaczyna od zera",
      "LazyColumn czyści się przy zmianie rozmiaru",
      "Data class nie przeżywa obrotu"
    ],
    "poprawna": 0,
    "wyjasnienie": "remember żyje tyle co kompozycja. rememberSaveable albo baza danych przeżyją odtworzenie."
  }
]
</textarea>
</div>

## Fiszki

<div class="fiszki" markdown="0">
<textarea hidden>
[
  { "przod": "Cieniowanie (shadowing)", "tyl": "Lokalna zmienna o tej samej nazwie co parametr zasłania go. Kotlin pokazuje ostrzeżenie — warto je czytać." },
  { "przod": "Podnoszenie stanu (state hoisting)", "tyl": "Stan trzyma rodzic, ekran dostaje wartość i lambdy do zmiany. W NotesFlow rodzicem jest App." },
  { "przod": "remember vs remember(klucz)", "tyl": "Bez klucza wartość liczy się raz. Z kluczem — od nowa, gdy klucz się zmieni." },
  { "przod": "remember vs rememberSaveable", "tyl": "rememberSaveable przeżywa odtworzenie aktywności (np. obrót ekranu); remember nie." },
  { "przod": "Po co sealed interface dla ekranów?", "tyl": "Każdy ekran niesie swoje dane, a when musi obsłużyć wszystkie. Znika „!!”." },
  { "przod": "Czego nie używać w commonMain?", "tyl": "API Javy i Androida (java.*, android.*). Tylko API Kotlina albo expect/actual." },
  { "przod": "Jak dodać element do listy w stanie Compose?", "tyl": "Przypisz nową listę: notes = notes + note. Albo użyj mutableStateListOf." }
]
</textarea>
</div>

## Ćwiczenia z kodem

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "1. Zapisz: podmień albo dopisz",
  "jezyk": "kotlin",
  "polecenie": "Napisz `zapisz(notatki, nowa)`: jeśli na liście jest notatka o tym samym `id`, podmień ją (w tym samym miejscu). Jeśli nie — dopisz na końcu. Zwróć nową listę. Uruchom testy ▶.",
  "podpowiedzi": [
    "Najpierw sprawdź `notatki.any { it.id == nowa.id }`.",
    "Podmiana: `notatki.map { if (it.id == nowa.id) nowa else it }`; dopisanie: `notatki + nowa`."
  ]
}
</textarea>
<textarea hidden data-pole="start">
data class Note(
    val id: Long,
    val title: String,
    val content: String
)

fun zapisz(
    notatki: List<Note>,
    nowa: Note
): List<Note> {
    // TODO
    return notatki
}
</textarea>
<textarea hidden data-pole="testy">
import org.junit.Assert.assertEquals
import org.junit.Test

class ZapiszTest {
    private val a = Note(1, "A", "a")
    private val b = Note(2, "B", "b")

    @Test fun dopisujeNowa() {
        val c = Note(3, "C", "c")
        assertEquals(listOf(a, b, c), zapisz(listOf(a, b), c))
    }

    @Test fun podmieniaWTymSamymMiejscu() {
        val a2 = Note(1, "A2", "nowa treść")
        assertEquals(listOf(a2, b), zapisz(listOf(a, b), a2))
    }

    @Test fun pustaLista() {
        assertEquals(listOf(a), zapisz(emptyList(), a))
    }
}
</textarea>
<textarea hidden data-pole="rozwiazanie">
data class Note(
    val id: Long,
    val title: String,
    val content: String
)

fun zapisz(
    notatki: List<Note>,
    nowa: Note
): List<Note> =
    if (notatki.any { it.id == nowa.id })
        notatki.map {
            if (it.id == nowa.id) nowa else it
        }
    else notatki + nowa
</textarea>
</div>

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "2. Następne id bez Javy",
  "jezyk": "kotlin",
  "polecenie": "Zamiast `System.currentTimeMillis()` napisz `nastepneId(notatki)`: największe `id` na liście + 1. Dla pustej listy zwróć `1`. Uruchom testy ▶.",
  "podpowiedzi": [
    "`maxOfOrNull { it.id }` zwraca null dla pustej listy.",
    "`(notatki.maxOfOrNull { it.id } ?: 0L) + 1`"
  ]
}
</textarea>
<textarea hidden data-pole="start">
data class Note(
    val id: Long,
    val title: String,
    val content: String
)

fun nastepneId(notatki: List<Note>): Long {
    // TODO
    return 0
}
</textarea>
<textarea hidden data-pole="testy">
import org.junit.Assert.assertEquals
import org.junit.Test

class NastepneIdTest {
    @Test fun pustaLista() {
        assertEquals(1L, nastepneId(emptyList()))
    }

    @Test fun najwiekszePlusJeden() {
        val lista = listOf(
            Note(1, "A", ""), Note(5, "B", ""), Note(3, "C", "")
        )
        assertEquals(6L, nastepneId(lista))
    }
}
</textarea>
<textarea hidden data-pole="rozwiazanie">
data class Note(
    val id: Long,
    val title: String,
    val content: String
)

fun nastepneId(notatki: List<Note>): Long =
    (notatki.maxOfOrNull { it.id } ?: 0L) + 1
</textarea>
</div>

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "3. Napraw NotesScreen",
  "jezyk": "tekst",
  "polecenie": "Popraw ekran tak, by pokazywał notatki z parametru `notes`. Usuń lokalną listę i zbędny `MaterialTheme` (motyw ustawia `App`).",
  "sprawdzenia": [
    { "opis": "Nie ma lokalnej zmiennej notes", "nie_zawiera": "va[lr]\\s+notes\\s*=" },
    { "opis": "Nie ma drugiego MaterialTheme", "nie_zawiera": "MaterialTheme\\s*\\{" },
    { "opis": "Lista rysuje parametr notes", "zawiera": "items\\s*\\(\\s*notes\\s*\\)" },
    { "opis": "Kliknięcie dalej woła onNoteClick", "zawiera": "onNoteClick\\s*\\(\\s*note\\s*\\)" },
    { "opis": "Jest Scaffold", "zawiera": "Scaffold\\s*\\(" }
  ],
  "podpowiedzi": [
    "Lokalne „val notes = …” zasłania parametr o tej samej nazwie.",
    "Usuń blok „val notes = listOf(…)” i zamień „MaterialTheme { … }” na samą jego zawartość."
  ]
}
</textarea>
<textarea hidden data-pole="start">
@Composable
fun NotesScreen(
    notes: List<Note>,
    onNoteClick: (Note) -> Unit,
    onAddClick: () -> Unit
) {
    MaterialTheme {
        val notes = listOf(
            Note(1, "Zakupy", "Mleko, chleb")
        )
        Scaffold(/* pasek, przycisk + */) { p ->
            LazyColumn(Modifier.padding(p)) {
                items(notes) { note ->
                    NoteCard(note) {
                        onNoteClick(note)
                    }
                }
            }
        }
    }
}
</textarea>
<textarea hidden data-pole="rozwiazanie">
@Composable
fun NotesScreen(
    notes: List<Note>,
    onNoteClick: (Note) -> Unit,
    onAddClick: () -> Unit
) {
    Scaffold(/* pasek, przycisk + */) { p ->
        LazyColumn(Modifier.padding(p)) {
            items(notes) { note ->
                NoteCard(note) {
                    onNoteClick(note)
                }
            }
        }
    }
}
</textarea>
</div>

## Ćwiczenia w projekcie

1. **Łatwe** — dodaj usuwanie: funkcję `deleteNote(notes, id)` w `NoteList.kt`, test do niej w `NoteListTest` i przycisk „Usuń” w pasku edytora.
2. **Średnie** — w `NotesScreen` pokaż komunikat „Brak notatek”, gdy lista jest pusta, i skróć długą treść na karcie do 3 linii (`maxLines`, `overflow`).
3. **Trudniejsze** — obsłuż systemowy przycisk wstecz na Androidzie tak, by z edytora wracał do listy, a nie zamykał aplikację. Sprawdź, czy da się to zrobić we wspólnym kodzie, czy potrzeba `expect`/`actual`.

??? tip "Podpowiedź do ćwiczenia 1"
    `notes.filterNot { it.id == id }` zwraca nową listę bez tej notatki. W `NoteForm` dodaj opcjonalny parametr `onDelete: (() -> Unit)? = null` i pokazuj przycisk tylko, gdy nie jest `null` (przy nowej notatce nie ma czego usuwać).

## Do poczytania

- [Stan w Compose (Android Developers)](https://developer.android.com/develop/ui/compose/state)
- [Klasy i interfejsy sealed (Kotlin)](https://kotlinlang.org/docs/sealed-classes.html)
- [Zapisywanie stanu UI w Compose](https://developer.android.com/develop/ui/compose/state-saving)
