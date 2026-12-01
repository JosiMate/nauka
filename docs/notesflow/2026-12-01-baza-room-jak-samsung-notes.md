---
title: "Baza danych Room 3 w KMP: notatki, foldery i kosz jak w Samsung Notes"
date: 2026-12-01
projekt: NotesFlow
commity: []
tags:
  - Kotlin
  - Compose Multiplatform
  - Room
  - baza danych
  - Flow
---

# Baza danych Room 3 w KMP: notatki, foldery i kosz jak w Samsung Notes

!!! abstract "W skrócie"
    Notatki żyły tylko w pamięci i znikały po zamknięciu aplikacji. Dodaliśmy bazę SQLite przez **Room 3** — jedna definicja we wspólnym kodzie działa na Androidzie i na Windows. Na wzór Samsung Notes doszły foldery, ulubione, kosz na 30 dni i zapis przy wyjściu z notatki. Uczysz się: encja, DAO, `Flow`, KSP i `expect`/`actual`.

## Problem

- Lista notatek była w `remember` → po zamknięciu aplikacji pusto.
- Brakowało tego, co ma Samsung Notes: folderów, ulubionych, kosza.
- Usunięcie notatki musi dać się cofnąć.

## Co zrobiliśmy

**1. Gradle** — Room 3.0.3, KSP 2.3.13, `sqlite-bundled`. KSP generuje kod osobno dla każdej platformy:

```kotlin
dependencies {
    add("kspAndroid", libs.androidx.room3.compiler)
    add("kspJvm", libs.androidx.room3.compiler)
}
room3 {
    schemaDirectory("$projectDir/schemas")
}
```

**2. Encje** — `Note` jest teraz wierszem tabeli `notes` (skrócone):

=== "Przed"

    ```kotlin
    data class Note(
        val id: Long,
        val title: String,
        val content: String
    )
    ```

=== "Po"

    ```kotlin
    @Entity(tableName = "notes", …)
    data class Note(
        @PrimaryKey(autoGenerate = true)
        val id: Long = 0,
        val folderId: Long? = null,
        val title: String = "",
        val content: String = "",
        val createdAt: Long,
        val updatedAt: Long,
        val isFavorite: Boolean = false,
        val deletedAt: Long? = null
    )
    ```

`deletedAt = null` to zwykła notatka, a czas oznacza „w koszu od…”. Do tego encja `Folder` i klucz obcy `folderId` → `folders.id`.

**3. DAO** — zapytania SQL. Listy zwracają `Flow`, zapisy są `suspend`:

```kotlin
@Query("SELECT * FROM notes " +
    "WHERE deletedAt IS NULL " +
    "ORDER BY updatedAt DESC")
fun observeAll(): Flow<List<Note>>

@Query("UPDATE notes SET deletedAt = " +
    ":deletedAt WHERE id = :id")
suspend fun setDeletedAt(id: Long, deletedAt: Long?)
```

(W kodzie zapytania są w jednej linii; tu podzielone dla telefonu.)

**4. Baza i platformy** — `AppDatabase` we wspólnym kodzie, a plik bazy tworzy każda platforma po swojemu:

```kotlin
// commonMain – Room sam dopisze actual
expect object AppDatabaseConstructor :
    RoomDatabaseConstructor<AppDatabase>

// androidMain
Room.databaseBuilder<AppDatabase>(
    context = appContext,
    name = dbFile.absolutePath
)

// jvmMain – %APPDATA%\NotesFlow\notesflow.db
Room.databaseBuilder<AppDatabase>(
    name = File(dir, "notesflow.db").absolutePath
)
```

**5. Repozytorium** — `NotesRepository` ukrywa DAO, ustawia daty i wybiera zapytanie wg filtra (`NoteFilter`: Wszystkie, Ulubione, Folder, Kosz).

**6. Ekran** — `Flow` z bazy staje się stanem Compose. Po każdej zmianie w tabeli lista odświeża się sama:

```kotlin
val notes by remember(filter) {
    repository.observe(filter)
}.collectAsState(initial = emptyList())
```

**7. Jak w Samsung Notes**

- Nie ma przycisku „Zapisz”. Wyjście z notatki (strzałka albo systemowe „wstecz”) zapisuje zmiany. Pusta nowa notatka nie jest zapisywana.
- „Do kosza” tylko ustawia `deletedAt`. W Koszu są „Przywróć”, „Usuń” i „Opróżnij”. Przy starcie aplikacja kasuje notatki starsze niż 30 dni.
- Nad listą są filtry: Wszystkie, ★ Ulubione, foldery, „+ Folder” i Kosz. Nowa notatka trafia do folderu, który akurat oglądasz.
- Systemowe „wstecz” obsługuje `expect fun PlatformBackHandler`. Na Androidzie to `BackHandler`, a na komputerze nic nie robi.

## Dlaczego tak

| Rozwiązanie | Zalety | Wady | Wybrane? |
|---|---|---|---|
| Room 3 | oficjalny, KMP, `Flow`, migracje | KSP, więcej Gradle | ✅ |
| Room 2.x | dużo przykładów w sieci | tryb utrzymania, nowości tylko w 3 | ❌ |
| SQLDelight | SQL w plikach `.sq`, dojrzały w KMP | inny styl niż reszta Androida | ❌ |
| Pliki JSON (jak LessonFlow) | zero bibliotek | szukanie, filtry i kosz trzeba pisać ręcznie | ❌ |

Przy notatkach będzie dużo filtrowania, a później wyszukiwanie i pismo odręczne. Do tego potrzebna jest baza z zapytaniami. Room 3 to kierunek Google dla KMP, a Room 2.x dostaje już tylko poprawki.

**Kosz zamiast kasowania** (tzw. *soft delete*): jedno pole `deletedAt` zamiast osobnej tabeli. Przywrócenie to `deletedAt = null`, a notatka zostaje ze swoim folderem i datami.

**Autozapis zamiast przycisku**: tak działa Samsung Notes, a użytkownik nie straci tekstu przez to, że zapomniał nacisnąć „Zapisz”.

## Pojęcia do zapamiętania

- **Encja (`@Entity`)** — klasa = tabela, obiekt = wiersz. U nas `Note` i `Folder`.
- **DAO (`@Dao`)** — interfejs z zapytaniami; Room pisze implementację. `NoteDao`, `FolderDao`.
- **`Flow`** — strumień wartości w czasie. Room wysyła nową listę po każdej zmianie tabeli.
- **KSP** — generator kodu w czasie kompilacji. Z adnotacji Room tworzy klasy DAO i bazy.
- **`expect`/`actual`** — deklaracja we wspólnym kodzie, a wykonanie osobno dla każdej platformy. `AppDatabaseConstructor` (pisze go Room) i `PlatformBackHandler` (piszemy my).
- **Soft delete** — „usunięcie” przez oznaczenie wiersza zamiast `DELETE`.
- **Migracja** — przepis na zmianę tabel między wersjami bazy. Schematy lądują w `shared/schemas/`.

## Typowe pułapki

- **Zmiana encji bez podbicia `version`** → aplikacja wysypie się przy otwarciu bazy. Każda zmiana pól = nowa wersja + migracja.
- **Brak `kspJvm`** → na Androidzie działa, a na komputerze błąd „brak actual dla AppDatabaseConstructor”.
- **`implementation` zamiast `api`** dla Room w module `shared` → `desktopApp` nie widzi `RoomDatabase`, choć używa `AppDatabase`.
- **Blokujące DAO** (`fun getAll(): List<Note>` bez `suspend`) — Room 3 tego nie przepuści.
- **Druga instancja bazy** (np. tworzona w każdej aktywności) → ostrzeżenia i rozjechane dane. Stąd `NotesDatabase` jako jeden obiekt na proces.

## Sprawdź się

<div class="quiz" markdown="0">
<textarea hidden>
[
  {
    "pytanie": "Dlaczego lista notatek odświeża się sama po zapisaniu zmian?",
    "opcje": [
      "App co sekundę odpytuje bazę",
      "DAO zwraca Flow, a Room wysyła nową listę po każdej zmianie tabeli",
      "rememberSaveable zapisuje listę na dysk"
    ],
    "poprawna": 1,
    "wyjasnienie": "collectAsState zamienia Flow w stan Compose. Nowa lista z bazy = przerysowanie ekranu."
  },
  {
    "pytanie": "Co robi „Do kosza” w NotesFlow?",
    "opcje": [
      "Wykonuje DELETE na wierszu",
      "Ustawia deletedAt na bieżący czas",
      "Przenosi notatkę do tabeli trash"
    ],
    "poprawna": 1,
    "wyjasnienie": "To soft delete: wiersz zostaje, a filtr „deletedAt IS NULL” ukrywa go z listy. Przywrócenie = deletedAt = null."
  },
  {
    "pytanie": "Dodajesz do Note pole color i nic więcej nie zmieniasz. Co się stanie u użytkownika z istniejącą bazą?",
    "opcje": [
      "Room sam doda kolumnę",
      "Aplikacja się wysypie: schemat nie zgadza się z wersją bazy",
      "Nowe pole będzie zawsze null"
    ],
    "poprawna": 1,
    "wyjasnienie": "Trzeba podbić version w @Database i dodać migrację (np. AutoMigration)."
  },
  {
    "pytanie": "Po co w Gradle osobno kspAndroid i kspJvm?",
    "opcje": [
      "Room generuje kod osobno dla każdej platformy",
      "Żeby build był szybszy",
      "kspJvm jest potrzebne tylko do testów"
    ],
    "poprawna": 0,
    "wyjasnienie": "Bez kspJvm wersja na komputer nie dostanie wygenerowanego actual dla AppDatabaseConstructor."
  },
  {
    "pytanie": "Dlaczego plik bazy tworzą osobne funkcje w androidMain i jvmMain?",
    "opcje": [
      "Bo SQL na Windows jest inny",
      "Bo miejsce pliku zależy od platformy: Context na Androidzie, folder APPDATA na Windows",
      "Bo Room nie działa w commonMain"
    ],
    "poprawna": 1,
    "wyjasnienie": "Definicja bazy, encje i DAO są wspólne. Różni się tylko to, gdzie leży plik."
  },
  {
    "pytanie": "Użytkownik czyści tytuł i treść istniejącej notatki i wychodzi. Co robi App?",
    "opcje": [
      "Zapisuje pustą notatkę",
      "Przenosi notatkę do kosza",
      "Ignoruje zmianę"
    ],
    "poprawna": 1,
    "wyjasnienie": "Pusta notatka nie ma sensu, ale kasowanie od razu byłoby ryzykowne — kosz pozwala ją odzyskać."
  }
]
</textarea>
</div>

## Fiszki

<div class="fiszki" markdown="0">
<textarea hidden>
[
  { "przod": "Encja (@Entity)", "tyl": "Klasa = tabela, obiekt = wiersz. W NotesFlow: Note i Folder." },
  { "przod": "DAO", "tyl": "Interfejs z zapytaniami (@Query, @Upsert). Implementację generuje Room przez KSP." },
  { "przod": "Flow z DAO", "tyl": "Strumień list: Room wysyła nową listę po każdej zmianie tabeli. W Compose: collectAsState." },
  { "przod": "Room 3: jakie funkcje DAO są dozwolone?", "tyl": "Tylko suspend albo zwracające typ reaktywny (np. Flow). Blokujące — nie." },
  { "przod": "Soft delete", "tyl": "Zamiast DELETE ustawiasz znacznik (deletedAt). Łatwo przywrócić; lista filtruje „IS NULL”." },
  { "przod": "expect / actual", "tyl": "Deklaracja we wspólnym kodzie, wykonanie dla każdej platformy. Np. PlatformBackHandler." },
  { "przod": "Zmieniasz pola encji — co jeszcze?", "tyl": "Podbij version w @Database i dodaj migrację. Schematy są w shared/schemas." }
]
</textarea>
</div>

## Ćwiczenia z kodem

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "1. Ile dni zostało w koszu?",
  "jezyk": "kotlin",
  "polecenie": "Napisz `dniWKoszu(usunieto, teraz)` (czasy w ms). Notatka znika po 30 dniach od `usunieto`. Zwróć pełne dni, które zostały, zaokrąglając w górę; nigdy mniej niż 0. Uruchom testy ▶.",
  "podpowiedzi": [
    "Najpierw policz, ile ms zostało: `usunieto + 30 * DZIEN - teraz`.",
    "Zaokrąglenie w górę dzieleniem całkowitym: `(zostalo + DZIEN - 1) / DZIEN`."
  ]
}
</textarea>
<textarea hidden data-pole="start">
const val DZIEN = 24L * 60 * 60 * 1000

fun dniWKoszu(
    usunieto: Long,
    teraz: Long
): Int {
    // TODO
    return 0
}
</textarea>
<textarea hidden data-pole="testy">
import org.junit.Assert.assertEquals
import org.junit.Test

class DniWKoszuTest {
    @Test fun dopieroUsunieta() {
        assertEquals(30, dniWKoszu(0, 0))
    }

    @Test fun zaokraglaWGore() {
        assertEquals(30, dniWKoszu(0, DZIEN / 2))
        assertEquals(1, dniWKoszu(0, 29 * DZIEN + 1))
    }

    @Test fun poTerminie() {
        assertEquals(0, dniWKoszu(0, 30 * DZIEN))
        assertEquals(0, dniWKoszu(0, 45 * DZIEN))
    }
}
</textarea>
<textarea hidden data-pole="rozwiazanie">
const val DZIEN = 24L * 60 * 60 * 1000

fun dniWKoszu(
    usunieto: Long,
    teraz: Long
): Int {
    val zostalo = usunieto + 30 * DZIEN - teraz
    if (zostalo <= 0) return 0
    return ((zostalo + DZIEN - 1) / DZIEN).toInt()
}
</textarea>
</div>

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "2. Zapytanie DAO: kosz",
  "jezyk": "tekst",
  "polecenie": "Uzupełnij `observeTrash()`: notatki w koszu (`deletedAt` nie jest puste), najnowiej usunięte na górze. Funkcja ma zwracać `Flow` listy.",
  "sprawdzenia": [
    { "opis": "Jest adnotacja @Query", "zawiera": "@Query\\s*\\(" },
    { "opis": "Czyta z tabeli notes", "zawiera": "FROM\\s+notes", "flagi": "is" },
    { "opis": "Bierze tylko notatki w koszu", "zawiera": "deletedAt\\s+IS\\s+NOT\\s+NULL", "flagi": "is" },
    { "opis": "Sortuje po deletedAt malejąco", "zawiera": "ORDER\\s+BY\\s+deletedAt\\s+DESC", "flagi": "is" },
    { "opis": "Zwraca Flow<List<Note>>", "zawiera": "fun\\s+observeTrash\\s*\\(\\s*\\)\\s*:\\s*Flow\\s*<\\s*List\\s*<\\s*Note\\s*>\\s*>" },
    { "opis": "Nie jest suspend (Flow wystarczy)", "nie_zawiera": "suspend\\s+fun\\s+observeTrash" }
  ],
  "podpowiedzi": [
    "Wzoruj się na observeAll: zmień warunek WHERE i kolumnę w ORDER BY.",
    "WHERE deletedAt IS NOT NULL ORDER BY deletedAt DESC"
  ]
}
</textarea>
<textarea hidden data-pole="start">
@Dao
interface NoteDao {
    @Query("SELECT * FROM notes " +
        "WHERE deletedAt IS NULL " +
        "ORDER BY updatedAt DESC")
    fun observeAll(): Flow<List<Note>>

    // TODO: observeTrash()
}
</textarea>
<textarea hidden data-pole="rozwiazanie">
@Dao
interface NoteDao {
    @Query("SELECT * FROM notes " +
        "WHERE deletedAt IS NULL " +
        "ORDER BY updatedAt DESC")
    fun observeAll(): Flow<List<Note>>

    @Query("SELECT * FROM notes " +
        "WHERE deletedAt IS NOT NULL " +
        "ORDER BY deletedAt DESC")
    fun observeTrash(): Flow<List<Note>>
}
</textarea>
</div>

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "3. Filtr notatek bez bazy",
  "jezyk": "kotlin",
  "polecenie": "Napisz `widoczne(notatki, filtr)`, które robi to samo co zapytania DAO: `Wszystkie` – nie w koszu; `Ulubione` – nie w koszu i ulubione; `WFolderze(id)` – nie w koszu i w tym folderze; `Kosz` – tylko w koszu. Wynik posortuj od najnowszej (`zmieniono` malejąco). Uruchom testy ▶.",
  "podpowiedzi": [
    "Użyj `when (filtr)` z `is Filtr.WFolderze` – kompilator wymusi wszystkie przypadki.",
    "Najpierw odfiltruj notatki spoza kosza (`usunieto == null`), potem zawęź je wg filtra; na końcu `sortedByDescending { it.zmieniono }`."
  ]
}
</textarea>
<textarea hidden data-pole="start">
data class N(
    val id: Long,
    val folder: Long?,
    val ulubiona: Boolean,
    val zmieniono: Long,
    val usunieto: Long?
)

sealed interface Filtr {
    data object Wszystkie : Filtr
    data object Ulubione : Filtr
    data class WFolderze(val id: Long) : Filtr
    data object Kosz : Filtr
}

fun widoczne(
    notatki: List<N>,
    filtr: Filtr
): List<N> {
    // TODO
    return notatki
}
</textarea>
<textarea hidden data-pole="testy">
import org.junit.Assert.assertEquals
import org.junit.Test

class WidoczneTest {
    private val a = N(1, null, false, 10, null)
    private val b = N(2, 7, true, 30, null)
    private val c = N(3, 7, false, 20, null)
    private val d = N(4, 7, true, 40, 99)
    private val wszystkie = listOf(a, b, c, d)

    private fun ids(f: Filtr) = widoczne(wszystkie, f).map { it.id }

    @Test fun wszystkieBezKoszaOdNajnowszej() {
        assertEquals(listOf(2L, 3L, 1L), ids(Filtr.Wszystkie))
    }

    @Test fun ulubione() {
        assertEquals(listOf(2L), ids(Filtr.Ulubione))
    }

    @Test fun folder() {
        assertEquals(listOf(2L, 3L), ids(Filtr.WFolderze(7)))
    }

    @Test fun kosz() {
        assertEquals(listOf(4L), ids(Filtr.Kosz))
    }
}
</textarea>
<textarea hidden data-pole="rozwiazanie">
data class N(
    val id: Long,
    val folder: Long?,
    val ulubiona: Boolean,
    val zmieniono: Long,
    val usunieto: Long?
)

sealed interface Filtr {
    data object Wszystkie : Filtr
    data object Ulubione : Filtr
    data class WFolderze(val id: Long) : Filtr
    data object Kosz : Filtr
}

fun widoczne(
    notatki: List<N>,
    filtr: Filtr
): List<N> {
    val zwykle = notatki.filter {
        it.usunieto == null
    }
    val wynik = when (filtr) {
        Filtr.Wszystkie -> zwykle
        Filtr.Ulubione ->
            zwykle.filter { it.ulubiona }
        is Filtr.WFolderze ->
            zwykle.filter { it.folder == filtr.id }
        Filtr.Kosz -> notatki.filter {
            it.usunieto != null
        }
    }
    return wynik.sortedByDescending {
        it.zmieniono
    }
}
</textarea>
</div>

## Ćwiczenia w projekcie

1. **Łatwe** — przenoszenie do folderu: w `NoteDao` dodaj `UPDATE notes SET folderId = :folderId WHERE id = :id`, metodę w repozytorium i wybór folderu w edytorze (np. `DropdownMenu` w pasku).
2. **Średnie** — wyszukiwarka: zapytanie z `LIKE '%' || :tekst || '%'` po tytule i treści (bez kosza) i pole wyszukiwania nad listą. Sprawdź wielkość liter w polskich znakach.
3. **Trudniejsze** — kolor notatki jak w Samsung Notes: pole `color: Int?` w `Note`, `version = 2` i `autoMigrations = [AutoMigration(from = 1, to = 2)]`. Zainstaluj najpierw wersję 1 z kilkoma notatkami i sprawdź, że po aktualizacji nic nie zginęło.

??? tip "Podpowiedź do ćwiczenia 3"
    Automatyczna migracja potrzebuje pliku schematu wersji 1 (`shared/schemas/…/1.json`), który Room zapisał przy pierwszym buildzie — dlatego schematy trzyma się w repozytorium. Nowe pole z wartością domyślną (`= null`) Room doda sam.

## Do poczytania

- [Room dla Kotlin Multiplatform (Android Developers)](https://developer.android.com/kotlin/multiplatform/room)
- [Room 3.0 — informacje o wydaniu](https://developer.android.com/jetpack/androidx/releases/room3)
- [Flow w Kotlinie](https://kotlinlang.org/docs/flow.html)
