---
title: "Lokaty, konta oszczędnościowe i wyciąg Raisin: odsetki, podatek Belki, XIRR i migracja bazy"
date: 2026-12-03
projekt: MojeFinanse
commity: []
tags:
  - Kotlin Multiplatform
  - SQLDelight
  - finanse
  - parsowanie PDF
  - XIRR
---

# Lokaty, konta oszczędnościowe i wyciąg Raisin

!!! abstract "W skrócie"
    Aplikacja umiała tylko P2P. Dodaliśmy lokaty i konta oszczędnościowe
    oraz import wyciągu Raisin (PDF). Uczysz się: jak bank liczy odsetki
    i podatek Belki, jak czytać wyciąg bez znaku kwoty, jak sprawdzić go
    saldem, czym jest XIRR i jak bezpiecznie dodać kolumny do bazy.

## Problem

- Wyciąg Raisin (konto Overnight, lokata 3 mies.) nie dawał się wczytać.
- Nie było gdzie wpisać lokaty: oprocentowania, dat, dnia zapadalności.
- Ukryty błąd: słowo **„odsetek”** nie było rozpoznawane jako odsetki,
  bo szukaliśmy fragmentu `odsetk` („odsetki” pasuje, „odsetek” — nie!).
- Drugi ukryty błąd: podatek pobrany przez bank na lokacie
  **zmniejszał** podatek należny z P2P (liczony był od sumy wszystkich kont).

## Co zrobiliśmy

1. **`Savings.kt`** (nowy) — rodzaj konta `AccountType`, stan lokaty
   `depositStatus`, odnowienie `nextTerm`, rozpoznanie nagłówka Raisin.
2. **`P2p.kt`** — parser wyciągu Raisin z kontrolą salda, poprawka
   słowa kluczowego, podatek liczony **osobno dla każdego konta**.
3. **`4.sqm`** — migracja bazy: 4 nowe kolumny w tabeli kont.
4. **`P2pService.kt`** — zakładanie konta z pierwszą wpłatą, rozliczenie
   lokaty (odnów albo zakończ), import Raisin z automatycznym kontem.
5. **UI** — zakładka „Odsetki” z sekcjami, karta lokaty z paskiem postępu,
   dialog rozliczenia, karta na Pulpicie z najbliższą lokatą.

### Model konta: nowe pola z wartościami domyślnymi

=== "Przed"

    ```kotlin
    data class P2pPlatform(
        val id: Long,
        val name: String,
        val currency: String,
    )
    ```

=== "Po"

    ```kotlin
    data class P2pPlatform(
        val id: Long,
        val name: String,
        val currency: String,
        val type: AccountType = AccountType.P2P,
        val ratePct: Double? = null,
        val startDate: LocalDate? = null,
        val endDate: LocalDate? = null,
    )
    ```

Dzięki wartościom domyślnym stary kod `P2pPlatform(1, "Mintos", "EUR")`
(np. w testach) kompiluje się bez zmian.

### Migracja bazy

```sql
-- 4.sqm: wersja 4 -> 5
ALTER TABLE P2pPlatform ADD COLUMN type TEXT NOT NULL DEFAULT 'P2P';
ALTER TABLE P2pPlatform ADD COLUMN rate REAL;
ALTER TABLE P2pPlatform ADD COLUMN start_date TEXT;
ALTER TABLE P2pPlatform ADD COLUMN end_date TEXT;
```

Istniejące platformy dostają `type = 'P2P'` z `DEFAULT` — nic nie trzeba
przepisywać. SQLDelight liczy wersję bazy z liczby plików `.sqm`.

### Stan lokaty (fragment, uproszczony)

```kotlin
val days = start.daysUntil(end)
val gross = round2(principal * rate / 100 * days / 365)
val tax = round2(gross * 0.19)       // podatek Belki
val net = gross - tax
```

Kapitał to **wartość konta w dniu startu** — po odnowieniu zawiera już
odsetki z poprzedniego okresu (kapitalizacja).

### Podatek osobno dla każdego konta

=== "Przed"

    ```kotlin
    val taxDue = max(0.0,
        incomePln * 0.19 - withheldPln)
    ```

=== "Po"

    ```kotlin
    for ((_, perPlatform) in list.groupBy { it.platformId }) {
        // … pIncome, pWithheld dla jednego konta
        due += max(0.0, pIncome * 0.19 - pWithheld)
    }
    ```

## Dlaczego tak

| Rozwiązanie | Zalety | Wady | Wybrane? |
|---|---|---|---|
| Lokaty w tabeli P2P + kolumna `type` | XIRR, import, kopia, podatek działają od razu | Nazwa tabeli myli | ✅ |
| Osobne tabele na lokaty | „Czystszy” model | Duplikacja całej logiki | ❌ |

Przeważyło to, że lokata to też „konto z wpłatami, odsetkami i podatkiem” —
ta sama matematyka. Nazwę tabeli zostawiliśmy, bo zmiana wymagałaby
migracji z kopiowaniem danych, a nic by nie dała użytkownikowi.

Druga decyzja: **wyciąg Raisin nie ma znaku kwoty** (obciążenia i uznania
w tej samej kolumnie tekstu). Odrzuciliśmy zgadywanie po pozycji kolumny
(PDF różnie układa tekst) — kierunek bierzemy z **typu operacji**,
a poprawność sprawdzamy **saldem po każdej operacji**.

## Pojęcia do zapamiętania

- **Procent prosty, dni/365** — odsetki = kapitał × stopa × dni / 365.
  Tak liczy większość polskich banków dla lokat (`depositStatus`).
- **Podatek Belki** — 19% od odsetek, na lokatach pobiera go bank
  („Podatek źródłowy” na wyciągu), więc nie wpisujesz go w PIT.
- **Kapitalizacja** — dopisanie odsetek do kapitału; u nas przy odnowieniu
  lokaty nowy kapitał = stary + odsetki netto.
- **Kontrola salda** — `saldo_poprzednie ± kwota == saldo_z_wyciągu`;
  jeden błąd w parsowaniu od razu wychodzi na jaw.
- **XIRR** — roczna stopa zwrotu z nieregularnych wpłat i wypłat; taka
  stopa `r`, przy której suma zdyskontowanych przepływów = 0.
- **Migracja `ALTER TABLE … ADD COLUMN … DEFAULT`** — dodaje kolumnę
  bez ruszania istniejących wierszy.

## Typowe pułapki

- **Podciąg słowa ≠ rdzeń słowa.** `"odsetek".contains("odsetk")` to
  `false`! Polska odmiana zmienia końcówki — testuj na prawdziwych formach.
- **Kwoty z odstępem tysięcy** („10 090,55”) — regex musi znać spację
  w środku liczby, inaczej „10” i „090,55” staną się dwiema kwotami.
- **Kolejność linii w PDF** zależy od biblioteki (pypdf, PDFBox).
  Nazwę banku szukamy po treści („Bank”), a nie „linia po nagłówku”.
- **Sumowanie podatku przez konta** — nadpłata na jednym koncie nie
  może „zjeść” podatku z innego.
- **Zmiana kolejności pól w `data class`** psuje wywołania pozycyjne —
  nowe pola dopisuj na końcu, z wartościami domyślnymi.

## Sprawdź się

<div class="quiz" markdown="0">
<textarea hidden>
[
  {
    "pytanie": "Lokata 10 000 zł na 6% rocznie przez 90 dni (dni/365). Ile wynoszą odsetki brutto?",
    "opcje": ["150,00 zł", "147,95 zł", "600,00 zł", "121,50 zł"],
    "poprawna": 1,
    "wyjasnienie": "10 000 × 0,06 × 90/365 = 147,95 zł. 150 zł wyszłoby przy liczeniu kwartału jako 1/4 roku."
  },
  {
    "pytanie": "Dlaczego parser Raisin bierze kierunek kwoty z typu operacji, a nie ze znaku?",
    "opcje": ["Bo tak jest szybciej", "Bo na wyciągu kwoty nie mają znaku, a kolumny obciążeń i uznań zlewają się w tekście PDF", "Bo Kotlin nie umie czytać minusów", "Bo wpłaty zawsze są większe od wypłat"],
    "poprawna": 1,
    "wyjasnienie": "Po wyciągnięciu tekstu z PDF obie kolumny dają jedną liczbę bez znaku. Typ („Wpłata”, „Podatek źródłowy”) jednoznacznie mówi o kierunku."
  },
  {
    "pytanie": "Konto A: odsetki 100 zł, bank pobrał 19,05 zł. Konto B (P2P): odsetki 100 zł, nic nie pobrano. Ile podatku do dopłaty?",
    "opcje": ["18,95 zł", "19,00 zł", "38,00 zł", "0 zł"],
    "poprawna": 1,
    "wyjasnienie": "Liczymy osobno: A → max(0; 19 − 19,05) = 0, B → 19. Razem 19 zł. Suma łączna (38 − 19,05 = 18,95) błędnie odejmowałaby nadpłatę z lokaty."
  },
  {
    "pytanie": "Co daje kontrola „saldo po operacji” podczas importu?",
    "opcje": ["Przyspiesza import", "Wykrywa błędnie odczytaną kwotę albo kierunek operacji", "Zastępuje XIRR", "Usuwa duplikaty"],
    "poprawna": 1,
    "wyjasnienie": "Jeśli poprzednie saldo ± kwota ≠ saldo z wyciągu, coś zostało źle odczytane — dostajesz ostrzeżenie zamiast cicho złych danych."
  },
  {
    "pytanie": "Po co nowe pola w P2pPlatform mają wartości domyślne?",
    "opcje": ["Żeby baza była mniejsza", "Żeby stary kod tworzący P2pPlatform(id, nazwa, waluta) dalej się kompilował", "Bo SQLDelight tego wymaga", "Żeby XIRR był dokładniejszy"],
    "poprawna": 1,
    "wyjasnienie": "To kompatybilność wsteczna: istniejące wywołania i testy nie wymagają zmian."
  },
  {
    "pytanie": "Lokata 3-miesięczna 01.01–01.04 zostaje odnowiona. Jaki będzie nowy kapitał?",
    "opcje": ["Taki sam jak poprzedni", "Poprzedni + odsetki brutto", "Poprzedni + odsetki netto (po podatku)", "Tylko odsetki"],
    "poprawna": 2,
    "wyjasnienie": "Bank wypłaca na lokatę odsetki po potrąceniu podatku. Aplikacja liczy kapitał jako wartość konta w dniu startu, więc to wychodzi samo."
  }
]
</textarea>
</div>

## Fiszki

<div class="fiszki" markdown="0">
<textarea hidden>
[
  { "przod": "Wzór na odsetki z lokaty (procent prosty)", "tyl": "kapitał × stopa × dni / 365, potem podatek 19% zaokrąglony do grosza" },
  { "przod": "Podatek Belki na lokacie — kto go płaci?", "tyl": "Pobiera go bank w dniu wypłaty odsetek („Podatek źródłowy”). Nie wpisujesz go w PIT." },
  { "przod": "Co to jest XIRR?", "tyl": "Roczna stopa r, przy której suma przepływów zdyskontowanych (1+r)^(dni/365) daje zero. Uwzględnia terminy wpłat i wypłat." },
  { "przod": "Kontrola salda w parserze", "tyl": "poprzednie saldo ± kwota musi równać się saldu z wyciągu — inaczej zgłoś błąd" },
  { "przod": "Bezpieczne dodanie kolumny w SQLite", "tyl": "ALTER TABLE … ADD COLUMN … DEFAULT … w nowym pliku .sqm (SQLDelight podbija wersję bazy)" },
  { "przod": "Dlaczego \"odsetek\".contains(\"odsetk\") == false?", "tyl": "Bo „odsetk” to nie podciąg „odsetek” (o-d-s-e-t-e-k). Szukaj wspólnego początku: „odset”." },
  { "przod": "Kiedy lokata jest „zakończona”?", "tyl": "Gdy po ostatniej operacji wartość konta spadła do zera (wszystko wypłacone)." }
]
</textarea>
</div>

## Ćwiczenia z kodem

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "1. Odsetki z lokaty i podatek Belki",
  "jezyk": "python",
  "polecenie": "Napisz `odsetki_lokaty(kapital, stopa_pct, dni)`, która zwraca krotkę `(brutto, podatek, netto)`. Brutto = kapitał × stopa/100 × dni/365, podatek = 19% brutto; obie kwoty zaokrąglij do grosza (`round(x, 2)`). Netto = brutto − podatek (też zaokrąglij).",
  "podpowiedzi": [
    "Najpierw policz brutto i zaokrąglij, dopiero od zaokrąglonego licz podatek.",
    "brutto = round(kapital * stopa_pct / 100 * dni / 365, 2); podatek = round(brutto * 0.19, 2)"
  ]
}
</textarea>
<textarea hidden data-pole="start">
def odsetki_lokaty(kapital, stopa_pct, dni):
    # TODO: policz brutto, podatek, netto
    return (0.0, 0.0, 0.0)
</textarea>
<textarea hidden data-pole="testy">
def test_przyklad_z_lekcji():
    wynik = odsetki_lokaty(10000, 6.0, 90)
    assert wynik == (147.95, 28.11, 119.84), f"Dla 10000 zł, 6%, 90 dni oczekiwano (147.95, 28.11, 119.84), jest {wynik}"

def test_caly_rok():
    wynik = odsetki_lokaty(5000, 4.0, 365)
    assert wynik == (200.0, 38.0, 162.0), f"Rok na 4% od 5000 zł: oczekiwano (200.0, 38.0, 162.0), jest {wynik}"

def test_zero_dni():
    wynik = odsetki_lokaty(1000, 5.0, 0)
    assert wynik == (0.0, 0.0, 0.0), f"Dla 0 dni odsetek nie ma, jest {wynik}"
</textarea>
<textarea hidden data-pole="rozwiazanie">
def odsetki_lokaty(kapital, stopa_pct, dni):
    brutto = round(kapital * stopa_pct / 100
                   * dni / 365, 2)
    podatek = round(brutto * 0.19, 2)
    netto = round(brutto - podatek, 2)
    return (brutto, podatek, netto)
</textarea>
</div>

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "2. Wiersz wyciągu i kontrola salda",
  "jezyk": "kotlin",
  "polecenie": "Uzupełnij `parsujWiersz(linia)`. Wiersz ma postać `DD.MM.RRRR Typ kwota saldo`, np. `01.07.2025 Podatek źródłowy 17,21 10 073,34`. Kwoty mają przecinek i spacje tysięcy. Zwróć `Wiersz(typ, kwotaZeZnakiem, saldo)`, gdzie kwota jest ujemna dla `Wypłata` i `Podatek źródłowy`, dodatnia dla innych. Dla niepasującej linii zwróć `null`. Funkcja `saldoOk` jest gotowa. Uruchom testy ▶.",
  "podpowiedzi": [
    "Regex na kwotę: \\d{1,3}(?: \\d{3})*,\\d{2} — a cały wiersz: data, (.+?), kwota, kwota, koniec linii.",
    "Kwotę zamień tak: s.replace(\" \", \"\").replace(',', '.').toDouble(); znak ustal przez typ in setOf(\"Wypłata\", \"Podatek źródłowy\")."
  ]
}
</textarea>
<textarea hidden data-pole="start">
data class Wiersz(
    val typ: String,
    val kwota: Double,
    val saldo: Double,
)

fun parsujWiersz(linia: String): Wiersz? {
    // TODO
    return null
}

fun saldoOk(
    poprzednie: Double,
    w: Wiersz,
): Boolean =
    Math.abs(poprzednie + w.kwota - w.saldo) < 0.005
</textarea>
<textarea hidden data-pole="testy">
import org.junit.Assert.*
import org.junit.Test

class WierszTest {
    @Test fun wplata() {
        val w = parsujWiersz("09.05.2025 Wpłata 5 000,00 10 000,00")
        assertEquals(Wiersz("Wpłata", 5000.0, 10000.0), w)
    }

    @Test fun odsetkiDodatnie() {
        val w = parsujWiersz("01.07.2025 Księgowanie odsetek 90,55 10 090,55")!!
        assertEquals("Księgowanie odsetek", w.typ)
        assertEquals(90.55, w.kwota, 1e-9)
        assertEquals(10090.55, w.saldo, 1e-9)
    }

    @Test fun podatekUjemny() {
        val w = parsujWiersz("01.07.2025 Podatek źródłowy 17,21 10 073,34")!!
        assertEquals(-17.21, w.kwota, 1e-9)
        assertTrue("saldo powinno się zgadzać", saldoOk(10090.55, w))
    }

    @Test fun wyplataUjemna() {
        val w = parsujWiersz("04.08.2025 Wypłata 1 234,56 765,44")!!
        assertEquals(-1234.56, w.kwota, 1e-9)
        assertTrue(saldoOk(2000.0, w))
    }

    @Test fun nieWiersz() {
        assertNull(parsujWiersz("Saldo otwarcia 5 000,00"))
        assertNull(parsujWiersz("Strona 1 z 2"))
    }
}
</textarea>
<textarea hidden data-pole="rozwiazanie">
data class Wiersz(
    val typ: String,
    val kwota: Double,
    val saldo: Double,
)

private const val K =
    """\d{1,3}(?: \d{3})*,\d{2}"""
private val WZOR = Regex(
    """^\d{2}\.\d{2}\.\d{4} (.+?) ($K) ($K)$"""
)
private val UJEMNE =
    setOf("Wypłata", "Podatek źródłowy")

private fun liczba(s: String): Double =
    s.replace(" ", "")
        .replace(',', '.').toDouble()

fun parsujWiersz(linia: String): Wiersz? {
    val m = WZOR.find(linia.trim())
        ?: return null
    val typ = m.groupValues[1]
    val k = liczba(m.groupValues[2])
    val znak = if (typ in UJEMNE) -1 else 1
    return Wiersz(
        typ, znak * k, liczba(m.groupValues[3])
    )
}

fun saldoOk(
    poprzednie: Double,
    w: Wiersz,
): Boolean =
    Math.abs(poprzednie + w.kwota - w.saldo) < 0.005
</textarea>
</div>

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "3. XIRR metodą bisekcji",
  "jezyk": "python",
  "polecenie": "Napisz `xirr(przeplywy)`. Dostajesz listę par `(dzien, kwota)`: wpłaty ujemne, wypłaty i wartość końcowa dodatnie; `dzien` liczony od pierwszego przepływu. Szukaj stopy `r` z przedziału −0,99…10, dla której `npv(r) = suma(kwota / (1+r)**(dzien/365)) = 0`. Użyj bisekcji (np. 200 kroków) i zwróć `r`.",
  "podpowiedzi": [
    "npv maleje, gdy r rośnie (dla typowej inwestycji). Jeśli npv(środek) > 0, szukaj w prawej połowie.",
    "lo, hi = -0.99, 10.0; w pętli mid = (lo+hi)/2; if npv(mid) > 0: lo = mid else: hi = mid; na końcu return (lo+hi)/2"
  ]
}
</textarea>
<textarea hidden data-pole="start">
def xirr(przeplywy):
    def npv(r):
        # TODO: suma zdyskontowanych kwot
        return 0.0
    # TODO: bisekcja
    return 0.0
</textarea>
<textarea hidden data-pole="testy">
def test_rok_dziesiec_procent():
    r = xirr([(0, -1000), (365, 1100)])
    assert abs(r - 0.10) < 1e-6, f"1000 → 1100 po roku to 10%, jest {r:.6f}"

def test_dwie_wplaty():
    r = xirr([(0, -1000), (182, -1000), (365, 2100)])
    assert abs(r - 0.0670) < 5e-4, f"Oczekiwano ok. 6,7% rocznie, jest {r:.4%}"

def test_strata():
    r = xirr([(0, -1000), (365, 900)])
    assert abs(r + 0.10) < 1e-6, f"1000 → 900 po roku to −10%, jest {r:.6f}"
</textarea>
<textarea hidden data-pole="rozwiazanie">
def xirr(przeplywy):
    def npv(r):
        return sum(k / (1 + r) ** (d / 365)
                   for d, k in przeplywy)
    lo, hi = -0.99, 10.0
    for _ in range(200):
        mid = (lo + hi) / 2
        if npv(mid) > 0:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2
</textarea>
</div>

## Ćwiczenia w projekcie

1. **Łatwe** — dodaj do karty konta oszczędnościowego szacunek odsetek
   **na rok brutto** obok netto (`savingsMonthlyNet` w `Savings.kt`
   pokazuje, jak to liczyć).
2. **Średnie** — w `RaisinTest` dopisz test wyciągu, w którym jedno saldo
   jest celowo błędne, i sprawdź, że `errors` nie jest puste.
3. **Trudniejsze** — dodaj „zerwanie lokaty”: przycisk, który przed
   terminem zapisuje wypłatę samego kapitału, bez odsetek
   (wzoruj się na `settleDeposit` w `P2pService.kt`).

??? tip "Podpowiedź do ćwiczenia 2"
    Weź test `wyciagRaisin`, zmień saldo w jednym wierszu
    (np. `3 000,00` na `3 001,00`) i użyj `assertTrue(p.errors.isNotEmpty())`.

## Do poczytania

- [SQLDelight — migracje](https://sqldelight.github.io/sqldelight/latest/android_sqlite/migrations/)
- [SQLite — ALTER TABLE](https://www.sqlite.org/lang_altertable.html)
- [kotlinx-datetime — LocalDate](https://github.com/Kotlin/kotlinx-datetime)
