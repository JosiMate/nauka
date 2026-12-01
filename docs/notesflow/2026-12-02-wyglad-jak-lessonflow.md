---
title: "Wygląd jak w LessonFlow: własny motyw, tokeny i ikony bez biblioteki"
date: 2026-12-02
projekt: NotesFlow
commity: []
tags:
  - Kotlin
  - Compose Multiplatform
  - Material 3
  - motyw
  - design system
---

# Wygląd jak w LessonFlow: własny motyw, tokeny i ikony bez biblioteki

!!! abstract "W skrócie"
    NotesFlow miał domyślny, fioletowy Material. Przenieśliśmy system wizualny LessonFlow: granatowe tło z gwiazdkami, szklane karty z paskiem, turkus i bursztyn, pigułki filtrów, logo w nagłówku. Uczysz się, jak zbudować własny motyw (`MaterialTheme` + `CompositionLocal`), trzymać wygląd w tokenach i rysować ikony z danych SVG.

## Problem

- Ekrany wyglądały jak szablon: białe tło, domyślne kolory, `TopAppBar`.
- NotesFlow ma być „z tej samej rodziny” co LessonFlow (ta sama ikona, te same kolory).
- Brak biblioteki ikon — tylko znaki „←”, „★”, „+”.

## Co zrobiliśmy

Wszystko w `shared/commonMain`, więc wygląd jest ten sam na Androidzie i Windows.

**1. Paleta i motyw** (`ui/theme/`)

- `Palette.kt` — te same wartości ARGB co w LessonFlow (`NAVY_BACKGROUND`, `TURQUOISE`, `AMBER`…).
- `Theme.kt` — `NotesFlowTheme`: ciemny / jasny schemat Material 3 według systemu, kształty (karty 20 dp, okna 28 dp), pogrubione nagłówki.
- Tokeny: `NfShape`, `NfSpace` (marginesy, obramowanie 1 dp, dotyk 48 dp), `NfType` (tytuł ekranu > nagłówek sekcji > tytuł karty > treść > metadane).

**2. Kolory spoza Material 3** — tło nieba, „szkło” kart i gwiazdki są w `CompositionLocal`:

```kotlin
val LocalNfExtra =
    staticCompositionLocalOf { DarkExtra }

CompositionLocalProvider(
    LocalNfExtra provides
        if (dark) DarkExtra else LightExtra
) {
    MaterialTheme(
        colorScheme =
            if (dark) DarkColors else LightColors,
        typography = NfTypography,
        shapes = NfShapesM3,
        content = content
    )
}
```

**3. Komponenty** (`ui/components/`)

| Komponent | Wygląd |
|---|---|
| `SkyBackground` | gradient nieba + 26 rozmytych gwiazdek (ciemny) |
| `AccentCard` | szklana karta, obwódka 1 dp, pasek 4 dp z lewej |
| `NfFilterChip` | pigułka; zaznaczona: tło i obwódka w akcencie + ✓ |
| `NfFab` / `NfButton` | turkus, poświata tylko w ciemnym |
| `EmptyState` | ikona w kole, tytuł, zachęta, przycisk |

**4. Ikony i logo bez biblioteki** — `ImageVector` z danych ścieżki SVG:

```kotlin
private fun icon(name: String, path: String) =
    ImageVector.Builder(
        name = name,
        defaultWidth = 24.dp,
        defaultHeight = 24.dp,
        viewportWidth = 24f,
        viewportHeight = 24f
    ).addPath(
        pathData = addPathNodes(path),
        fill = SolidColor(Color.Black)
    ).build()
```

Logo w nagłówku to te same ścieżki co ikona aplikacji (kartka + rysik), więc nie ma osobnego pliku graficznego.

**5. Ekrany**

=== "Przed"

    ```kotlin
    Scaffold(topBar = {
        TopAppBar(title = { Text("NotesFlow") })
    }, …)
    // Card + Text("★") + FilterChip
    ```

=== "Po (skrócone)"

    ```kotlin
    NotesFlowTheme {
        SkyBackground {
            Scaffold(
                containerColor = Color.Transparent,
                floatingActionButton = {
                    NfFab(NfIcons.Add, …)
                }
            ) { … Header(…); FilterBar(…) … }
        }
    }
    ```

- Lista: nagłówek z logo i linią kontekstu („Wszystkie notatki · 12”), pigułki (Wszystkie, Ulubione — bursztyn, foldery — fiolet, Kosz — czerwień), sekcje **ULUBIONE** i **NOTATKI**.
- Karta: pasek bursztynowy dla ulubionych, turkusowy dla reszty; folder jako metadane nad tytułem; gwiazdka po prawej.
- Edytor: „kartka” na szklanej karcie, pola bez ramek, w pasku ←, ☆/★ i kosz.

## Dlaczego tak

| Rozwiązanie | Zalety | Wady | Wybrane? |
|---|---|---|---|
| Własny motyw + tokeny | jeden wygląd w całej aplikacji, łatwa zmiana | trzeba napisać na starcie | ✅ |
| Kolory wpisywane w ekranach | szybko | każda zmiana w 20 miejscach, rozjazdy | ❌ |
| Moduł wspólny z LessonFlow | jedna paleta dla obu | dwa repozytoria muszą się zgrać | ❌ na razie |
| Biblioteka ikon Material | setki ikon | kolejna zależność i wersja do pilnowania | ❌ |

Kolory „szkła” i nieba nie mieszczą się w `colorScheme` Materiala, dlatego mają własny `CompositionLocal`. To ten sam wzór co `LessonFlowTheme.extra`.

## Pojęcia do zapamiętania

- **`colorScheme`** — role kolorów Material 3 (`primary`, `surface`, `onSurfaceVariant`…). Komponenty biorą kolory z ról, nie z nazw.
- **`CompositionLocal`** — wartość „w powietrzu” dla całego drzewa UI; czytasz ją bez przekazywania parametrem (`NotesFlowTheme.extra`).
- **Token** — nazwana wartość wyglądu (`NfShape.Card`, `NfSpace.CardGap`). Ekrany używają tokenów, nie liczb.
- **`readable()` / `strongAccent()`** — ten sam akcent podany jasno w ciemnym motywie i ciemniej w jasnym, żeby był czytelny.
- **`ImageVector`** — grafika wektorowa w kodzie; ścieżki SVG zamieniasz przez `addPathNodes`.
- **`drawBehind`** — rysowanie pod elementem (pasek karty, poświata) bez dodatkowych komponentów.

## Typowe pułapki

- **`Color(0xFF…)` w ekranie** zamiast palety → za miesiąc nikt nie wie, czemu dwa turkusy się różnią.
- **`Scaffold` bez `containerColor = Color.Transparent`** zakryje tło z gwiazdkami.
- **Poświata na każdej karcie** — w LessonFlow tylko dla głównej akcji i tego, co aktywne.
- **Akcent jako kolor tekstu w jasnym motywie** — turkus na bieli jest nieczytelny; stąd `readable()`.
- **Lambda ikony przez `?.let { { … } }`** może nie dostać typu `@Composable` — bezpieczniej `if (x != null) { { … } } else null`.

## Sprawdź się

<div class="quiz" markdown="0">
<textarea hidden>
[
  {
    "pytanie": "Gdzie trzymamy kolor „szkła” kart i gradient nieba?",
    "opcje": [
      "W colorScheme Material 3",
      "W CompositionLocal (NotesFlowTheme.extra)",
      "W każdym ekranie osobno"
    ],
    "poprawna": 1,
    "wyjasnienie": "colorScheme ma tylko role Materiala. Dodatkowe kolory motywu idą do własnego CompositionLocal."
  },
  {
    "pytanie": "Po co Scaffold dostaje containerColor = Color.Transparent?",
    "opcje": [
      "Żeby było widać SkyBackground pod spodem",
      "Żeby przyspieszyć rysowanie",
      "Bo inaczej nie działa FAB"
    ],
    "poprawna": 0,
    "wyjasnienie": "Domyślnie Scaffold maluje tło kolorem background i zasłania gradient z gwiazdkami."
  },
  {
    "pytanie": "Dlaczego ikony budujemy z danych ścieżki SVG zamiast dodać bibliotekę ikon?",
    "opcje": [
      "Bo biblioteka nie działa na Androidzie",
      "Potrzebujemy kilku ikon; to mniej zależności i wersji do pilnowania",
      "Bo ImageVector jest szybszy od każdej biblioteki"
    ],
    "poprawna": 1,
    "wyjasnienie": "Kilka ścieżek w NfIcons zastępuje całą bibliotekę. Przy dziesiątkach ikon decyzja mogłaby być inna."
  },
  {
    "pytanie": "Co robi readable(NfColors.Amber) w jasnym motywie?",
    "opcje": [
      "Zwraca ten sam bursztyn",
      "Przyciemnia bursztyn, żeby tekst był czytelny na jasnym tle",
      "Zamienia go na czarny"
    ],
    "poprawna": 1,
    "wyjasnienie": "Miesza kolor z ciemnym atramentem (lerp 0,6). W ciemnym motywie neon zostaje bez zmian."
  },
  {
    "pytanie": "Chcesz zmienić zaokrąglenie wszystkich kart z 20 na 16 dp. Gdzie?",
    "opcje": [
      "W każdym NoteCard i TrashCard",
      "W tokenie NfShape.Card (i shapes.large)",
      "W Palette.kt"
    ],
    "poprawna": 1,
    "wyjasnienie": "Po to są tokeny: jedna zmiana, cała aplikacja."
  }
]
</textarea>
</div>

## Fiszki

<div class="fiszki" markdown="0">
<textarea hidden>
[
  { "przod": "colorScheme", "tyl": "Role kolorów Material 3 (primary, surface, onSurfaceVariant…). Komponenty biorą kolory z ról." },
  { "przod": "CompositionLocal", "tyl": "Wartość dostępna w całym drzewie UI bez parametrów. U nas: NotesFlowTheme.extra (szkło, niebo, gwiazdki)." },
  { "przod": "Token wyglądu", "tyl": "Nazwana wartość (NfShape.Card, NfSpace.CardGap). Ekrany używają tokenów, nie liczb." },
  { "przod": "readable() vs strongAccent()", "tyl": "readable – akcent jako czytelny tekst; strongAccent – akcent na paski i obwódki. Oba ciemnieją w jasnym motywie." },
  { "przod": "ImageVector z SVG", "tyl": "ImageVector.Builder + addPath(addPathNodes(\"M…\")). Kolor nadaje Icon(tint = …)." },
  { "przod": "Gdzie poświata?", "tyl": "Tylko główna akcja i to, co aktywne (przycisk +). Karty i chipy – bez." }
]
</textarea>
</div>

## Ćwiczenia z kodem

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "1. Linia kontekstu w nagłówku",
  "jezyk": "kotlin",
  "polecenie": "Napisz `kontekst(filtr, liczba)`: `Wszystkie` → `\"Wszystkie notatki · 12\"`, `Ulubione` → `\"Ulubione · 3\"`, `Folder(nazwa)` → `\"Szkoła · 5\"`, `Kosz` → `\"Kosz · usunięcie po 30 dniach\"` (bez liczby). Uruchom testy ▶.",
  "podpowiedzi": [
    "Użyj `when (filtr)`; dla folderu `is Filtr.Folder -> …`.",
    "Szablon napisu: `\"${filtr.nazwa} · $liczba\"`. Kropka środkowa to znak ·"
  ]
}
</textarea>
<textarea hidden data-pole="start">
sealed interface Filtr {
    data object Wszystkie : Filtr
    data object Ulubione : Filtr
    data class Folder(val nazwa: String) : Filtr
    data object Kosz : Filtr
}

fun kontekst(filtr: Filtr, liczba: Int): String {
    // TODO
    return ""
}
</textarea>
<textarea hidden data-pole="testy">
import org.junit.Assert.assertEquals
import org.junit.Test

class KontekstTest {
    @Test fun wszystkie() {
        assertEquals("Wszystkie notatki · 12", kontekst(Filtr.Wszystkie, 12))
    }

    @Test fun ulubioneIFolder() {
        assertEquals("Ulubione · 3", kontekst(Filtr.Ulubione, 3))
        assertEquals("Szkoła · 5", kontekst(Filtr.Folder("Szkoła"), 5))
    }

    @Test fun koszBezLiczby() {
        assertEquals("Kosz · usunięcie po 30 dniach", kontekst(Filtr.Kosz, 7))
    }
}
</textarea>
<textarea hidden data-pole="rozwiazanie">
sealed interface Filtr {
    data object Wszystkie : Filtr
    data object Ulubione : Filtr
    data class Folder(val nazwa: String) : Filtr
    data object Kosz : Filtr
}

fun kontekst(filtr: Filtr, liczba: Int): String =
    when (filtr) {
        Filtr.Wszystkie -> "Wszystkie notatki · $liczba"
        Filtr.Ulubione -> "Ulubione · $liczba"
        is Filtr.Folder -> "${filtr.nazwa} · $liczba"
        Filtr.Kosz -> "Kosz · usunięcie po 30 dniach"
    }
</textarea>
</div>

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "2. Mieszanie kolorów (jak readable)",
  "jezyk": "kotlin",
  "polecenie": "Napisz `mieszaj(a, b, t)` dla kolorów ARGB zapisanych jako `Long` (np. `0xFFFBBF77`). Każdy kanał (A, R, G, B) liczysz osobno: `x + (y - x) * t`, zaokrąglone przez `roundToInt()`. `t = 0` → kolor `a`, `t = 1` → kolor `b`. Uruchom testy ▶.",
  "podpowiedzi": [
    "Kanał wyciągniesz przesunięciem i maską: `(kolor shr 16) and 0xFF` to czerwony.",
    "Napisz pomocniczą funkcję dla jednego kanału (przesunięcie 24, 16, 8, 0), a wynik złóż: `(a shl 24) or (r shl 16) or (g shl 8) or b`."
  ]
}
</textarea>
<textarea hidden data-pole="start">
import kotlin.math.roundToInt

fun mieszaj(a: Long, b: Long, t: Float): Long {
    // TODO
    return a
}
</textarea>
<textarea hidden data-pole="testy">
import org.junit.Assert.assertEquals
import org.junit.Test

class MieszajTest {
    @Test fun konce() {
        assertEquals(0xFFFBBF77, mieszaj(0xFFFBBF77, 0xFF0F172A, 0f))
        assertEquals(0xFF0F172A, mieszaj(0xFFFBBF77, 0xFF0F172A, 1f))
    }

    @Test fun polowa() {
        assertEquals(0xFF808080, mieszaj(0xFF000000, 0xFFFFFFFF, 0.5f))
    }

    @Test fun jakReadableWJasnym() {
        // bursztyn przyciemniony atramentem o 0,6
        assertEquals(0xFF6D5A49, mieszaj(0xFFFBBF77, 0xFF0F172A, 0.6f))
    }
}
</textarea>
<textarea hidden data-pole="rozwiazanie">
import kotlin.math.roundToInt

fun mieszaj(a: Long, b: Long, t: Float): Long {
    fun kanal(przes: Int): Long {
        val x = (a shr przes) and 0xFF
        val y = (b shr przes) and 0xFF
        return (x + (y - x) * t).roundToInt().toLong()
    }
    return (kanal(24) shl 24) or (kanal(16) shl 16) or
        (kanal(8) shl 8) or kanal(0)
}
</textarea>
</div>

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "3. Pole tekstowe „na kartce”",
  "jezyk": "tekst",
  "polecenie": "Uzupełnij `pageFieldColors()`: pole bez tła i bez podkreślenia – zarówno z fokusem, jak i bez. Użyj `TextFieldDefaults.colors(...)`.",
  "sprawdzenia": [
    { "opis": "Używa TextFieldDefaults.colors", "zawiera": "TextFieldDefaults\\.colors\\s*\\(" },
    { "opis": "Tło z fokusem przezroczyste", "zawiera": "focusedContainerColor\\s*=\\s*Color\\.Transparent" },
    { "opis": "Tło bez fokusu przezroczyste", "zawiera": "unfocusedContainerColor\\s*=\\s*Color\\.Transparent" },
    { "opis": "Bez podkreślenia z fokusem", "zawiera": "(^|[^n])focusedIndicatorColor\\s*=\\s*Color\\.Transparent" },
    { "opis": "Bez podkreślenia bez fokusu", "zawiera": "unfocusedIndicatorColor\\s*=\\s*Color\\.Transparent" }
  ],
  "podpowiedzi": [
    "Potrzebujesz czterech parametrów: dwa *ContainerColor i dwa *IndicatorColor.",
    "Każdy z nich ustaw na `Color.Transparent`."
  ]
}
</textarea>
<textarea hidden data-pole="start">
@Composable
private fun pageFieldColors() =
    TextFieldDefaults.colors(
        // TODO
    )
</textarea>
<textarea hidden data-pole="rozwiazanie">
@Composable
private fun pageFieldColors() =
    TextFieldDefaults.colors(
        focusedContainerColor = Color.Transparent,
        unfocusedContainerColor = Color.Transparent,
        focusedIndicatorColor = Color.Transparent,
        unfocusedIndicatorColor = Color.Transparent
    )
</textarea>
</div>

## Ćwiczenia w projekcie

1. **Łatwe** — dodaj w nagłówku przełącznik motywu (Systemowy / Jasny / Ciemny) i przekaż wybór do `NotesFlowTheme(dark = …)`. Na razie może być tylko w pamięci.
2. **Średnie** — motyw **Czarny** (OLED) jak w LessonFlow: tło `#000`, karty grafitowe, bez gwiazdek. Dopisz `BlackExtra` i ciemny schemat z innymi `surface*`.
3. **Trudniejsze** — wydziel `Palette` do wspólnego modułu dla LessonFlow i NotesFlow (np. mała biblioteka w osobnym repo albo `includeBuild`), żeby zmiana koloru działała w obu aplikacjach naraz.

??? tip "Podpowiedź do ćwiczenia 2"
    W LessonFlow czarny schemat to `DarkColors.copy(background = Color.Black, surface = …, surfaceContainer* = …)`, a w dodatkowych kolorach `stars = false` i niebo z trzech czarnych kolorów. Szkło ma wyższą nieprzezroczystość (0,9).

## Do poczytania

- [Motywy w Material 3 dla Compose](https://developer.android.com/develop/ui/compose/designsystems/material3)
- [CompositionLocal](https://developer.android.com/develop/ui/compose/compositionlocal)
- [Własny system wizualny w Compose](https://developer.android.com/develop/ui/compose/designsystems/custom)
