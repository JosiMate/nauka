---
title: "Czarny tekst na granacie: LocalContentColor i ekran Ustawień"
date: 2026-12-02
projekt: NotesFlow
commity: []
tags:
  - Kotlin
  - Compose Multiplatform
  - Material 3
  - CompositionLocal
  - ustawienia
---

# Czarny tekst na granacie: LocalContentColor i ekran Ustawień

!!! abstract "W skrócie"
    Po nowym wyglądzie tytuły kart i nagłówek były czarne na granatowym tle. Przyczyna: Compose bierze kolor tekstu z `LocalContentColor`, a ten domyślnie jest czarny — przezroczyste tło nie ustawiło innego. Naprawiliśmy to w jednym miejscu i dodaliśmy ekran **Ustawień** (motyw, rozmiar tekstu, o aplikacji) zapisywany na urządzeniu.

## Problem

- Tytuły notatek, „NotesFlow” w nagłówku i napisy pustych widoków — czarne, prawie niewidoczne.
- Tekst w pigułkach i polach edycji był w porządku (one ustawiają kolor same).
- Brakowało miejsca na ustawienia: motyw tylko systemowy, brak wyboru wielkości tekstu.

## Co zrobiliśmy

**1. Skąd `Text` bierze kolor** (uproszczone):

1. `color =` podany wprost → ten.
2. Inaczej kolor ze stylu (`style.color`) — w typografii zwykle *nieustawiony*.
3. Inaczej **`LocalContentColor.current`**.

`LocalContentColor` ustawiają `Surface` i `Scaffold`: wołają `contentColorFor(tło)`. Dla koloru ze schematu (`surface` → `onSurface`) to działa. Dla `Color.Transparent` albo półprzezroczystego „szkła” — nie ma pary, więc zostaje wartość wyżej. A na samej górze nikt jej nie ustawił → **czarny** (wartość domyślna).

**2. Poprawka** — tło aplikacji samo podaje kolor treści, a szklane powierzchnie mówią go wprost:

=== "Przed"

    ```kotlin
    Box(Modifier.background(sky)) {
        // gwiazdki…
        content()
    }
    ```

=== "Po"

    ```kotlin
    Box(Modifier.background(sky)) {
        // gwiazdki…
        CompositionLocalProvider(
            LocalContentColor provides
                MaterialTheme.colorScheme.onBackground
        ) {
            content()
        }
    }
    ```

Do tego `contentColor = onSurface` w `AccentCard` i karcie edytora oraz `contentColor = onBackground` w przezroczystych `Scaffold`.

**Czcionki** — LessonFlow używa domyślnej czcionki systemu (Roboto na Androidzie, Segoe UI na Windows), więc NotesFlow też. Rozjechane były tylko kolory, nie kroje.

**3. Ustawienia** (`settings/Settings.kt`)

- `ThemeMode`: Systemowy, Jasny, Ciemny, Czarny (OLED) — jak w LessonFlow.
- `TextSize`: Mały 0,9 · Standardowy 1 · Duży 1,15 · Największy 1,3.
- `SettingsRepository` trzyma `StateFlow<AppSettings>` i zapisuje każdą zmianę przez interfejs `SettingsStore`:
    - Android — `SharedPreferences`,
    - Windows — `java.util.prefs` (rejestr użytkownika).

```kotlin
interface SettingsStore {
    fun getString(key: String): String?
    fun putString(key: String, value: String)
}
```

**4. Motyw z ustawień** — `NotesFlowTheme(mode, textScale)`. Wielkość tekstu to mnożnik `fontScale`:

```kotlin
val density = LocalDensity.current
CompositionLocalProvider(
    LocalDensity provides Density(
        density.density,
        density.fontScale * textScale
    )
) { MaterialTheme(…) }
```

Rozmiary w `sp` rosną, a odstępy w `dp` zostają — układ się nie rozsypuje.

**5. Ekran Ustawień** — zębatka w nagłówku listy. Układ jak w LessonFlow: tytuł ekranu, nagłówki sekcji WERSALIKAMI (WYGLĄD, NOTATKI, O APLIKACJI), grupy na kartach, wybór pigułkami z ✓. Zmiana działa od razu.

**6. Paski systemowe** — przy motywie Ciemnym na jasnym systemie ikony paska stanu byłyby ciemne na ciemnym. `expect fun PlatformSystemBars(darkTheme)` — na Androidzie ustawia `isAppearanceLightStatusBars`, na komputerze nic.

## Dlaczego tak

| Rozwiązanie | Zalety | Wady | Wybrane? |
|---|---|---|---|
| `LocalContentColor` w tle aplikacji | jedno miejsce, działa dla każdego `Text` | trzeba pamiętać o szkle | ✅ |
| `color =` w każdym `Text` | wprost | dziesiątki miejsc, łatwo pominąć | ❌ |
| Ustawienia w `SharedPreferences` / `prefs` | proste, bez migracji bazy | osobny kod na platformę | ✅ |
| Ustawienia w tabeli Room | jedno miejsce danych | migracja bazy dla dwóch pól | ❌ |
| `expect class` dla magazynu | mniej kodu | trudniej podmienić w testach | ❌ |

Interfejs `SettingsStore` zamiast `expect` pozwala w testach podać `MemorySettingsStore` — test nie potrzebuje telefonu ani rejestru.

## Pojęcia do zapamiętania

- **`LocalContentColor`** — domyślny kolor tekstu i ikon dla wszystkiego „pod spodem”. Domyślnie czarny.
- **`contentColorFor(tło)`** — dobiera kolor treści do tła ze schematu (`surface` → `onSurface`); dla innych kolorów zwraca bieżący `LocalContentColor`.
- **`fontScale`** — mnożnik wielkości tekstu (`sp`); `dp` go nie słucha.
- **`StateFlow`** — strumień z zawsze dostępną bieżącą wartością (`.value`); w Compose: `collectAsState()`.
- **Wstrzykiwanie zależności przez interfejs** — klasa dostaje `SettingsStore` z zewnątrz, więc łatwo ją testować.

## Typowe pułapki

- **`Color.Transparent` jako tło `Surface`/`Scaffold`** → kolor treści nie z tej pary. Zawsze podaj `contentColor`.
- **Test tylko w jednym motywie** — błąd czarnego tekstu widać dopiero na ciemnym tle.
- **Zapis enuma po indeksie (`ordinal`)** — po dodaniu nowej wartości stare ustawienia „przeskoczą”. Zapisujemy `name` i czytamy przez `fromKey` z wartością domyślną.
- **Skalowanie przez `density` zamiast `fontScale`** powiększy też odstępy i ikony.

## Sprawdź się

<div class="quiz" markdown="0">
<textarea hidden>
[
  {
    "pytanie": "Dlaczego tytuły kart były czarne na granatowym tle?",
    "opcje": [
      "Bo typografia ma czarny kolor",
      "Text wziął LocalContentColor, którego nikt nie ustawił, więc został domyślny czarny",
      "Bo karta ma jasne tło"
    ],
    "poprawna": 1,
    "wyjasnienie": "Przezroczyste i szklane tła nie mają pary w schemacie, więc contentColorFor nie podał innego koloru."
  },
  {
    "pytanie": "Co zwraca contentColorFor(colorScheme.surface)?",
    "opcje": [
      "colorScheme.onSurface",
      "Zawsze Color.Black",
      "colorScheme.primary"
    ],
    "poprawna": 0,
    "wyjasnienie": "Dla kolorów ze schematu zwraca ich parę „on…”. Dla innych – bieżący LocalContentColor."
  },
  {
    "pytanie": "Rozmiar tekstu zmieniamy mnożąc fontScale. Co się dzieje z odstępami w dp?",
    "opcje": [
      "Rosną razem z tekstem",
      "Zostają takie same",
      "Maleją"
    ],
    "poprawna": 1,
    "wyjasnienie": "fontScale działa tylko na jednostki sp. Dzięki temu układ się nie rozjeżdża."
  },
  {
    "pytanie": "Po co SettingsStore jest interfejsem, a nie expect class?",
    "opcje": [
      "Bo expect nie działa na Androidzie",
      "W testach można podać MemorySettingsStore bez telefonu i rejestru",
      "Bo interfejs jest szybszy"
    ],
    "poprawna": 1,
    "wyjasnienie": "Repozytorium dostaje magazyn z zewnątrz, więc test sprawdza logikę na czystym Kotlinie."
  },
  {
    "pytanie": "Dlaczego zapisujemy ThemeMode.name, a nie ordinal?",
    "opcje": [
      "Bo name jest krótsze",
      "Po dodaniu nowej wartości w środku listy indeksy się przesuną i stare ustawienia zmienią znaczenie",
      "Bo SharedPreferences nie zapisuje liczb"
    ],
    "poprawna": 1,
    "wyjasnienie": "Nazwa zostaje stabilna. fromKey z wartością domyślną obsłuży też nieznaną nazwę."
  }
]
</textarea>
</div>

## Fiszki

<div class="fiszki" markdown="0">
<textarea hidden>
[
  { "przod": "Skąd Text bierze kolor?", "tyl": "color = → style.color → LocalContentColor (domyślnie czarny)." },
  { "przod": "contentColorFor(tło)", "tyl": "Para „on…” dla koloru ze schematu; dla innych (np. Transparent) – bieżący LocalContentColor." },
  { "przod": "Przezroczysty Scaffold / Surface", "tyl": "Zawsze podaj contentColor – inaczej treść weźmie kolor z góry (np. czarny)." },
  { "przod": "fontScale", "tyl": "Mnożnik dla sp. Zmienia tekst, nie zmienia odstępów w dp." },
  { "przod": "StateFlow", "tyl": "Strumień z bieżącą wartością (.value). W Compose: collectAsState()." },
  { "przod": "Enum w ustawieniach", "tyl": "Zapisuj name, czytaj przez fromKey z wartością domyślną. Nigdy ordinal." }
]
</textarea>
</div>

## Ćwiczenia z kodem

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "1. Bezpieczne czytanie ustawienia",
  "jezyk": "kotlin",
  "polecenie": "Napisz `Motyw.zKlucza(klucz)`: zwraca wartość o nazwie `klucz`, a dla `null` albo nieznanej nazwy – `SYSTEMOWY`. Uruchom testy ▶.",
  "podpowiedzi": [
    "Wszystkie wartości enuma to `entries`.",
    "`entries.firstOrNull { it.name == klucz } ?: SYSTEMOWY`"
  ]
}
</textarea>
<textarea hidden data-pole="start">
enum class Motyw {
    SYSTEMOWY, JASNY, CIEMNY, CZARNY;

    companion object {
        fun zKlucza(klucz: String?): Motyw {
            // TODO
            return JASNY
        }
    }
}
</textarea>
<textarea hidden data-pole="testy">
import org.junit.Assert.assertEquals
import org.junit.Test

class MotywTest {
    @Test fun znanaNazwa() {
        assertEquals(Motyw.CZARNY, Motyw.zKlucza("CZARNY"))
    }

    @Test fun brakWartosci() {
        assertEquals(Motyw.SYSTEMOWY, Motyw.zKlucza(null))
    }

    @Test fun nieznanaNazwa() {
        assertEquals(Motyw.SYSTEMOWY, Motyw.zKlucza("NEON"))
    }
}
</textarea>
<textarea hidden data-pole="rozwiazanie">
enum class Motyw {
    SYSTEMOWY, JASNY, CIEMNY, CZARNY;

    companion object {
        fun zKlucza(klucz: String?): Motyw =
            entries.firstOrNull { it.name == klucz }
                ?: SYSTEMOWY
    }
}
</textarea>
</div>

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "2. Jak działa contentColorFor",
  "jezyk": "kotlin",
  "polecenie": "Napisz `kolorTresci(tlo, pary, biezacy)`: jeśli `tlo` ma parę w mapie `pary` (tło → kolor treści), zwróć ją; inaczej zwróć `biezacy`. Kolory to napisy, np. `\"surface\"`. Uruchom testy ▶.",
  "podpowiedzi": [
    "Mapa zwraca `null`, gdy nie ma klucza.",
    "`pary[tlo] ?: biezacy`"
  ]
}
</textarea>
<textarea hidden data-pole="start">
fun kolorTresci(
    tlo: String,
    pary: Map<String, String>,
    biezacy: String
): String {
    // TODO
    return "czarny"
}
</textarea>
<textarea hidden data-pole="testy">
import org.junit.Assert.assertEquals
import org.junit.Test

class KolorTresciTest {
    private val pary = mapOf(
        "surface" to "onSurface",
        "primary" to "onPrimary"
    )

    @Test fun koloryZeSchematu() {
        assertEquals("onSurface", kolorTresci("surface", pary, "czarny"))
        assertEquals("onPrimary", kolorTresci("primary", pary, "czarny"))
    }

    @Test fun przezroczysteBierzeBiezacy() {
        assertEquals("czarny", kolorTresci("transparent", pary, "czarny"))
        assertEquals("onBackground", kolorTresci("glass", pary, "onBackground"))
    }
}
</textarea>
<textarea hidden data-pole="rozwiazanie">
fun kolorTresci(
    tlo: String,
    pary: Map<String, String>,
    biezacy: String
): String = pary[tlo] ?: biezacy
</textarea>
</div>

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "3. Kolor treści dla całego tła",
  "jezyk": "tekst",
  "polecenie": "Uzupełnij `SkyBackground`: wszystko w `content()` ma domyślnie dostać kolor `onBackground` ze schematu. Użyj `CompositionLocalProvider`.",
  "sprawdzenia": [
    { "opis": "Jest CompositionLocalProvider", "zawiera": "CompositionLocalProvider\\s*\\(" },
    { "opis": "Ustawia LocalContentColor", "zawiera": "LocalContentColor\\s+provides" },
    { "opis": "Kolor to onBackground ze schematu", "zawiera": "MaterialTheme\\.colorScheme\\.onBackground" },
    { "opis": "content() jest w środku providera", "zawiera": "provides[^}]*\\{\\s*content\\(\\)" },
    { "opis": "Bez sztywnego Color.White", "nie_zawiera": "Color\\.White" }
  ],
  "podpowiedzi": [
    "Składnia: CompositionLocalProvider(Lokal provides wartość) { … }.",
    "LocalContentColor provides MaterialTheme.colorScheme.onBackground, a w klamrach content()."
  ]
}
</textarea>
<textarea hidden data-pole="start">
@Composable
fun SkyBackground(
    content: @Composable () -> Unit
) {
    Box(Modifier.fillMaxSize()) {
        // TODO: domyślny kolor treści
        content()
    }
}
</textarea>
<textarea hidden data-pole="rozwiazanie">
@Composable
fun SkyBackground(
    content: @Composable () -> Unit
) {
    Box(Modifier.fillMaxSize()) {
        CompositionLocalProvider(
            LocalContentColor provides
                MaterialTheme.colorScheme.onBackground
        ) {
            content()
        }
    }
}
</textarea>
</div>

## Ćwiczenia w projekcie

1. **Łatwe** — dodaj w Ustawieniach przełącznik „Pokazuj treść na kartach” (domyślnie tak): nowe pole w `AppSettings`, klucz w `SettingsRepository`, warunek w `NoteCard`.
2. **Średnie** — sortowanie listy: „Ostatnio edytowane / Tytuł A–Z” w Ustawieniach. Zrób to w pamięci (`sortedBy`) albo jako drugie zapytanie DAO — porównaj oba podejścia.
3. **Trudniejsze** — wersja w „O aplikacji” jest wpisana na sztywno (`APP_VERSION`). Przekaż prawdziwą wersję z platformy: na Androidzie z `PackageManager`, na komputerze z właściwości systemowej ustawionej w `jvmArgs` (jak `lessonflow.version` w LessonFlow).

??? tip "Podpowiedź do ćwiczenia 3"
    W LessonFlow desktop: `jvmArgs += listOf("-Dlessonflow.version=$lessonFlowVersion")` w Gradle, a w kodzie `System.getProperty("lessonflow.version")`. Dla obu platform zrób `expect fun appVersion(): String` albo przekaż wersję parametrem do `App`.

## Do poczytania

- [CompositionLocal w Compose](https://developer.android.com/develop/ui/compose/compositionlocal)
- [Material 3 w Compose — kolory i treść](https://developer.android.com/develop/ui/compose/designsystems/material3)
- [StateFlow i SharedFlow](https://developer.android.com/kotlin/flow/stateflow-and-sharedflow)
