---
title: "<Krótki tytuł: czego się nauczę>"
date: RRRR-MM-DD
projekt: <LessonFlow | NotesFlow | MojeFinanse | …>
commity: [<hash>, <hash>]
tags:
  - <technologia, np. Android>
  - <pojęcie, np. widżety>
---

# <Tytuł>

!!! abstract "W skrócie"
    <2–3 zdania: jaki był problem, co zrobiliśmy, czego się z tego uczysz.>

## Problem

<Co nie działało albo czego brakowało — tak, jak widział to użytkownik.>

## Co zrobiliśmy

<Zmiany po kolei. Przy każdej: który plik i po co.>

=== "Przed"

    ```kotlin
    // fragment kodu przed zmianą (krótki)
    ```

=== "Po"

    ```kotlin
    // ten sam fragment po zmianie
    ```

## Dlaczego tak

| Rozwiązanie | Zalety | Wady | Wybrane? |
|---|---|---|---|
| <A> | | | ✅ |
| <B> | | | ❌ |

<Akapit: co przeważyło.>

## Pojęcia do zapamiętania

<Każde pojęcie: definicja własnymi słowami + gdzie wystąpiło w projekcie.>

## Typowe pułapki

- <Co łatwo zepsuć i jak to rozpoznać.>

## Sprawdź się

<div class="quiz" markdown="0">
<textarea hidden>
[
  { "pytanie": "…", "opcje": ["…", "…", "…"], "poprawna": 0, "wyjasnienie": "…" }
]
</textarea>
</div>

## Fiszki

<div class="fiszki" markdown="0">
<textarea hidden>
[
  { "przod": "…", "tyl": "…" }
]
</textarea>
</div>

## Ćwiczenia z kodem

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "1. <Krótko, co zrobić>",
  "jezyk": "xml",
  "polecenie": "<Polecenie; nazwy w `backtickach`>",
  "dozwolone": ["LinearLayout", "TextView"],
  "sprawdzenia": [
    { "opis": "<Co ma być>", "zawiera": "<regex>" },
    { "opis": "<Czego ma nie być>", "nie_zawiera": "<regex>" }
  ],
  "podpowiedzi": ["<Pierwsza, ogólna>", "<Druga, konkretna>"]
}
</textarea>
<textarea hidden data-pole="start">
<kod startowy>
</textarea>
<textarea hidden data-pole="rozwiazanie">
<wzorcowe rozwiązanie>
</textarea>
</div>

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "2. <Funkcja w Kotlinie>",
  "jezyk": "kotlin",
  "polecenie": "<Co ma robić funkcja>. Uruchom testy przyciskiem ▶.",
  "podpowiedzi": ["…", "…"]
}
</textarea>
<textarea hidden data-pole="start">
fun funkcja(x: Int): Int {
    // TODO
    return 0
}
</textarea>
<textarea hidden data-pole="testy">
import org.junit.Assert.assertEquals
import org.junit.Test

class FunkcjaTest {
    @Test fun przypadekPodstawowy() {
        assertEquals(4, funkcja(2))
    }
}
</textarea>
<textarea hidden data-pole="rozwiazanie">
fun funkcja(x: Int): Int = x * 2
</textarea>
</div>

## Ćwiczenia w projekcie

1. **<Łatwe>** — <powtórz to samo w innym miejscu>.
2. **<Średnie>** — <zmodyfikuj rozwiązanie>.
3. **<Trudniejsze>** — <przenieś pomysł gdzie indziej>.

??? tip "Podpowiedź do ćwiczenia 2"
    <…>

## Do poczytania

- [<Dokumentacja>](<adres>)
