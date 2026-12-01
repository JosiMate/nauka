---
title: "Komputer: widok Dzisiaj ze wspólnej logiki i kopii z telefonu"
date: 2026-12-01
projekt: LessonFlow
commity: [b2fee7b]
tags:
  - Kotlin
  - Compose Multiplatform
  - architektura
  - testy
---

# Komputer: widok Dzisiaj ze wspólnej logiki i kopii z telefonu

!!! abstract "W skrócie"
    Aplikacja na komputer umiała tylko pokazać siatkę planu. Dodaliśmy „Mój plan” i zakładkę **Dzisiaj** (Teraz / Następna, plan dnia, zadania). Prawie nic nie pisaliśmy od nowa: logika jest w module `core`, wspólnym z Androidem. Dane z telefonu (zastępstwa, dyżury, zadania) przychodzą z pliku kopii `.json`. Uczysz się, jak dzielić kod między platformy i jak testować to, co nie jest ekranem.

## Problem

Na komputerze dało się przeglądać plany klas i nauczycieli, ale:

- nie było „mojego” planu ani widoku dnia,
- zastępstwa, dyżury i zadania żyły tylko w telefonie.

Pytanie: czy pisać to wszystko drugi raz dla komputera?

## Co zrobiliśmy

1. **`DesktopToday.kt`** (moduł `desktop`, bez Compose) — czysta funkcja `build(...)`, która z planu, kopii i „teraz” składa dane widoku. Wywołuje gotowe rzeczy z `core`: `DayAgenda.build`, `LessonSchedule.snapshot`, `Greeting`, `Tasks.inView`.
2. **`DesktopState.kt`** — trzyma kopię z telefonu (`BackupCodec.decode`), zapisuje ją w folderze danych, pamięta klucz „Mojego planu” w `java.util.prefs`.
3. **`DesktopTodayView.kt`** — sam wygląd: zakładki, karty Teraz / Następna, lista planu dnia, „Do zrobienia”. Odświeża się co 20 s.
4. **Test** `DesktopTodayTest` — sprawdza logikę bez okna i bez sieci.

Jedna pułapka: na telefonie klucz planu może mieć prefiks szkoły (`s2:TEACHER:n36`), a na komputerze nie (`TEACHER:n36`). Porównujemy więc tylko rodzaj i id:

=== "Za prosto"

    ```kotlin
    // nie zadziała dla drugiej szkoły
    changes.filter { it.planKey == myKey }
    ```

=== "Po"

    ```kotlin
    fun sameTimetable(a: String?, b: String?): Boolean {
        if (a.isNullOrBlank() || b.isNullOrBlank()) return false
        return a.split(':').takeLast(2) ==
            b.split(':').takeLast(2)
    }
    ```

Odświeżanie zegara w widoku (Compose):

```kotlin
var now by remember { mutableStateOf(LocalDateTime.now()) }
LaunchedEffect(Unit) {
    while (true) {
        delay(20_000)
        now = LocalDateTime.now()
    }
}
val d = remember(t, state.backup, now) {
    DesktopToday.build(t, state.myKey, state.backup, now)
}
```

## Dlaczego tak

| Rozwiązanie | Zalety | Wady | Wybrane? |
|---|---|---|---|
| Logika w `core`, ekran osobno | jeden kod, te same wyniki co w telefonie, łatwe testy | trzeba pilnować, by `core` nie znał Androida | ✅ |
| Skopiować kod z aplikacji | szybki start | dwa miejsca do poprawiania, rozjadą się | ❌ |
| Wspólny ekran (Compose na obu) | jeszcze mniej kodu | ekran telefonu nie pasuje do szerokiego okna | ❌ na razie |

Dane z telefonu: wybraliśmy **plik kopii** zamiast synchronizacji na żywo. Nie trzeba serwera ani logowania, a format kopii już istniał (`BackupFile`). Wada: dane są aktualne na chwilę zrobienia kopii.

## Pojęcia do zapamiętania

- **Moduł wspólny (`core`)** — kod w czystym Kotlinie (JVM), bez Androida. Używa go i telefon, i komputer.
- **Czysta funkcja** — wynik zależy tylko od argumentów (tu także od `now` podanego z zewnątrz). Dzięki temu test może „ustawić” dowolną godzinę.
- **Stan w zwykłej klasie** — `var x by mutableStateOf(...)` w `DesktopState`: zmiana wartości sama odświeża ekran Compose.
- **`LaunchedEffect`** — korutyna związana z widokiem; znika razem z nim, więc pętla `while (true)` nie wycieka.
- **`remember(klucze)`** — przelicza wartość tylko, gdy zmieni się któryś klucz.

## Typowe pułapki

- Porównywanie kluczy `==`, gdy jedna strona ma prefiks — dane „znikają” bez błędu.
- `LocalDateTime.now()` wewnątrz logiki — testu nie da się wtedy powtórzyć. Podawaj czas jako argument.
- Kompilacja z bibliotekami Compose: przy JVM 17 trzeba `-jvm-target 17`, inaczej błąd „cannot inline bytecode built with JVM target 11”.

## Sprawdź się

<div class="quiz" markdown="0">
<textarea hidden>
[
  { "pytanie": "Dlaczego DesktopToday.build dostaje `now` jako argument, zamiast wołać LocalDateTime.now()?", "opcje": ["Żeby test mógł ustawić dowolną godzinę i dawał zawsze ten sam wynik", "Bo LocalDateTime.now() nie działa na Windows", "Żeby było szybciej"], "poprawna": 0, "wyjasnienie": "Czas z zewnątrz robi z funkcji czystą funkcję – test o 9:00 zawsze widzi 9:00." },
  { "pytanie": "Telefon zapisał zmianę z kluczem s2:TEACHER:n36, a na komputerze plan ma klucz TEACHER:n36. Co się stanie przy porównaniu ==?", "opcje": ["Zmiana zostanie pominięta bez żadnego błędu", "Program się wyłoży", "Kotlin sam usunie prefiks"], "poprawna": 0, "wyjasnienie": "Napisy są różne, filtr po cichu odrzuca zmianę – dlatego porównujemy tylko rodzaj i id." },
  { "pytanie": "Po co pętla odświeżania jest w LaunchedEffect, a nie w zwykłym wątku?", "opcje": ["Kończy się razem z widokiem, więc nic nie wycieka", "Bo wątki są zabronione w Kotlinie", "Żeby działała, gdy okno jest zamknięte"], "poprawna": 0, "wyjasnienie": "Korutyna LaunchedEffect jest anulowana, gdy widok znika z ekranu." },
  { "pytanie": "Co przeważyło za plikiem kopii zamiast synchronizacji na żywo?", "opcje": ["Brak serwera i logowania, gotowy format BackupFile", "Pliki są zawsze aktualne", "Synchronizacja jest niemożliwa w Kotlinie"], "poprawna": 0, "wyjasnienie": "Kopia już istniała w aplikacji. Ceną jest to, że dane są z chwili zrobienia kopii." },
  { "pytanie": "Kiedy remember(t, backup, now) { build(...) } policzy widok od nowa?", "opcje": ["Gdy zmieni się plan, kopia albo czas", "Przy każdym przerysowaniu ekranu", "Tylko raz, przy starcie"], "poprawna": 0, "wyjasnienie": "remember z kluczami przelicza wartość, gdy zmieni się któryś z kluczy." }
]
</textarea>
</div>

## Fiszki

<div class="fiszki" markdown="0">
<textarea hidden>
[
  { "przod": "Co trzymamy w module core?", "tyl": "Logikę w czystym Kotlinie bez Androida – używa jej telefon i komputer." },
  { "przod": "Czysta funkcja", "tyl": "Wynik zależy tylko od argumentów; łatwo ją testować." },
  { "przod": "mutableStateOf w zwykłej klasie", "tyl": "Zmiana wartości sama odświeża ekran Compose, który ją czyta." },
  { "przod": "LaunchedEffect(Unit) + while(true)", "tyl": "Pętla związana z widokiem – kończy się, gdy widok znika." },
  { "przod": "Klucz s2:TEACHER:n36 a TEACHER:n36", "tyl": "Ten sam plan; porównuj ostatnie dwie części (rodzaj i id)." },
  { "przod": "Dlaczego kopia .json, a nie synchronizacja?", "tyl": "Bez serwera i logowania; format już był. Wada: dane z chwili kopii." }
]
</textarea>
</div>

## Ćwiczenia z kodem

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "1. Ten sam plan?",
  "jezyk": "kotlin",
  "polecenie": "Napisz `sameTimetable(a, b)`: true, gdy dwa klucze oznaczają ten sam plan. Prefiks szkoły (`s2:`) pomijamy. Pusty lub null klucz – false. Uruchom testy ▶.",
  "podpowiedzi": ["Podziel klucz po dwukropku: `split(':')`.", "Porównaj `takeLast(2)` obu list; na początku sprawdź `isNullOrBlank()`."]
}
</textarea>
<textarea hidden data-pole="start">
fun sameTimetable(
    a: String?,
    b: String?
): Boolean {
    // TODO
    return false
}
</textarea>
<textarea hidden data-pole="testy">
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SameTimetableTest {
    @Test fun zPrefiksem() {
        assertTrue(sameTimetable("s2:TEACHER:n36", "TEACHER:n36"))
    }
    @Test fun inneId() {
        assertFalse(sameTimetable("TEACHER:n36", "TEACHER:n37"))
    }
    @Test fun innyRodzaj() {
        assertFalse(sameTimetable("CLASS:o5", "ROOM:o5"))
    }
    @Test fun pusty() {
        assertFalse(sameTimetable(null, "TEACHER:n36"))
        assertFalse(sameTimetable("", ""))
    }
}
</textarea>
<textarea hidden data-pole="rozwiazanie">
fun sameTimetable(
    a: String?,
    b: String?
): Boolean {
    if (a.isNullOrBlank() || b.isNullOrBlank()) {
        return false
    }
    return a.split(':').takeLast(2) ==
        b.split(':').takeLast(2)
}
</textarea>
</div>

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "2. Odliczanie do końca lekcji",
  "jezyk": "kotlin",
  "polecenie": "Napisz `odliczanie(minuty)`: poniżej 60 → `\"12 min\"`, od 60 → `\"1 h 5 min\"`. Ujemne traktuj jak 0.",
  "podpowiedzi": ["Najpierw `coerceAtLeast(0)`.", "Godziny to `m / 60`, reszta minut to `m % 60`."]
}
</textarea>
<textarea hidden data-pole="start">
fun odliczanie(minuty: Long): String {
    // TODO
    return ""
}
</textarea>
<textarea hidden data-pole="testy">
import org.junit.Assert.assertEquals
import org.junit.Test

class OdliczanieTest {
    @Test fun ponizejGodziny() {
        assertEquals("12 min", odliczanie(12))
    }
    @Test fun godzinaIWiecej() {
        assertEquals("1 h 5 min", odliczanie(65))
        assertEquals("2 h 0 min", odliczanie(120))
    }
    @Test fun ujemne() {
        assertEquals("0 min", odliczanie(-3))
    }
}
</textarea>
<textarea hidden data-pole="rozwiazanie">
fun odliczanie(minuty: Long): String {
    val m = minuty.coerceAtLeast(0)
    return if (m < 60) "$m min"
    else "${m / 60} h ${m % 60} min"
}
</textarea>
</div>

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "3. Zegar w widoku Compose",
  "jezyk": "tekst",
  "polecenie": "Uzupełnij fragment tak, by `now` zmieniało się co 30 sekund, a pętla kończyła się razem z widokiem.",
  "sprawdzenia": [
    { "opis": "Pętla jest w LaunchedEffect", "zawiera": "LaunchedEffect\\s*\\(" },
    { "opis": "Jest pętla while (true)", "zawiera": "while\\s*\\(\\s*true\\s*\\)" },
    { "opis": "Czeka 30 sekund przez delay", "zawiera": "delay\\s*\\(\\s*30[_]?000\\s*\\)" },
    { "opis": "Przypisuje nowy czas do now", "zawiera": "now\\s*=\\s*LocalDateTime\\.now\\(\\)" },
    { "opis": "Bez Thread.sleep (blokuje ekran)", "nie_zawiera": "Thread\\.sleep" }
  ],
  "podpowiedzi": ["LaunchedEffect(Unit) { … } uruchamia korutynę raz.", "W środku: while (true) { delay(30_000); now = … }"]
}
</textarea>
<textarea hidden data-pole="start">
var now by remember {
    mutableStateOf(LocalDateTime.now())
}
// TODO: odświeżaj now co 30 s
</textarea>
<textarea hidden data-pole="rozwiazanie">
var now by remember {
    mutableStateOf(LocalDateTime.now())
}
LaunchedEffect(Unit) {
    while (true) {
        delay(30_000)
        now = LocalDateTime.now()
    }
}
</textarea>
</div>

## Ćwiczenia w projekcie

1. **Łatwe** — w `DesktopToday.build` dodaj liczbę zadań na jutro (`Tasks` + `due == today.plusDays(1)`) i pokaż ją pod „Do zrobienia”.
2. **Średnie** — dopisz do `DesktopTodayTest` przypadek dnia wolnego z kopii (`customDaysOff`): podsumowanie ma zaczynać się od nazwy dnia wolnego.
3. **Trudniejsze** — pokaż w widoku Dzisiaj dyżury z jutra (`SchoolEvents.occurrences(events, today.plusDays(1), 1, dayOff)`) jako krótką listę.

??? tip "Podpowiedź do ćwiczenia 2"
    Zbuduj `BackupFile(settings = BackupSettings(customDaysOff = listOf(BackupDayOff("w", "2026-12-01", "2026-12-01", "Dzień dyrektorski"))))`.

## Do poczytania

- [Compose Multiplatform – aplikacje na komputer](https://www.jetbrains.com/help/kotlin-multiplatform-dev/compose-multiplatform-create-first-app.html)
- [Side-effects w Compose: LaunchedEffect](https://developer.android.com/develop/ui/compose/side-effects)
