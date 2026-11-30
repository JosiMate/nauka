---
title: Podgląd widżetu w systemowym wyborze widżetów
date: 2026-11-30
projekt: LessonFlow
commity: [abee346, ea64a9c]
tags:
  - Android
  - widżety
  - Glance
  - XML
---

# Podgląd widżetu w systemowym wyborze widżetów

!!! abstract "W skrócie"
    Widżet **Terminarz** pokazywał w wyborze widżetów tylko ikonę aplikacji, bo w jego opisie (`appwidget-provider`) nie było podglądu. Dodaliśmy statyczny układ XML z przykładowymi wpisami i podpięliśmy go atrybutem `android:previewLayout`. Uczysz się, jak launcher buduje podgląd, czym jest `RemoteViews` i jak jednym kształtem obsłużyć wiele kolorów.

## Problem

Po przytrzymaniu ekranu głównego → *Widżety* → LessonFlow:

- widżet główny miał ładny podgląd,
- **Terminarz** — tylko ikonę aplikacji.

Użytkownik nie widział, jak widżet wygląda, zanim go doda.

Przyczyna: launcher bierze podgląd z pliku opisu widżetu (`res/xml/termswidgetinfo.xml`). Główny widżet miał tam `previewLayout`, Terminarz — nie. Kod widżetu (Kotlin + Glance) nie ma tu nic do rzeczy: **launcher nie uruchamia kodu aplikacji, żeby narysować podgląd.**

## Co zrobiliśmy

1. **Nowy układ podglądu** `res/layout/termswidgetpreview.xml` — statyczna kopia wyglądu widżetu z wymyślonymi wpisami: nagłówek „2 grudnia / środa” z przyciskami „+” i odświeżania, dzień „DZIŚ · tydz. 49” z licznikiem, lekcja „TERAZ” w turkusowej karcie, dyżur „NASTĘPNE”, zebranie, dzień „JUTRO” z jednym zadaniem.
2. **Dwa kształty pomocnicze** (kafelek godziny i pigułka) — białe, barwione atrybutem `android:backgroundTint` na kolor zależny od rodzaju wpisu.
3. **Jedna linia w opisie widżetu** — `android:previewLayout` wskazuje nowy układ.

=== "Przed"

    ```xml
    <!-- res/xml/termswidgetinfo.xml (uproszczone) -->
    <appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
        android:minWidth="250dp"
        android:minHeight="180dp"
        android:resizeMode="horizontal|vertical"
        android:widgetCategory="home_screen" />
    ```

=== "Po"

    ```xml
    <!-- res/xml/termswidgetinfo.xml (uproszczone) -->
    <appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
        android:minWidth="250dp"
        android:minHeight="180dp"
        android:resizeMode="horizontal|vertical"
        android:widgetCategory="home_screen"
        android:previewLayout="@layout/termswidgetpreview" />
    ```

Fragment układu podglądu — **ilustracja zasady, nie dosłowny kod z commitu**:

```xml
<!-- res/layout/termswidgetpreview.xml — fragment -->
<LinearLayout
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:orientation="horizontal"
    android:background="@drawable/widgetrownow">   <!-- ten sam plik co w Glance -->

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="8:00"
        android:background="@drawable/shape_kafelek"  
        android:backgroundTint="#26A69A" />          <!-- biały kształt → turkus -->

    <TextView
        android:layout_width="0dp"
        android:layout_weight="1"
        android:layout_height="wrap_content"
        android:text="Informatyka · TERAZ" />
</LinearLayout>
```

## Dlaczego tak

| Rozwiązanie | Działa na | Zalety | Wady | Wybrane? |
|---|---|---|---|---|
| `previewLayout` (układ XML) | Android 12+ (API 31) | skaluje się, ostry na każdym ekranie, używa tych samych drawable co widżet, łatwo poprawić tekst | to **kopia** wyglądu — przy zmianie widżetu trzeba ją poprawić ręcznie | ✅ |
| `previewImage` (obrazek PNG) | wszystkie wersje | prosty, działa też na Androidzie 8–11 | trzeba robić od nowa zrzut przy każdej zmianie; nie dopasowuje się do rozmiaru ani motywu | ❌ (na razie) |
| Generowany podgląd z kodu Glance | Android 15+ | podgląd rysuje prawdziwy kod widżetu, więc nie rozjeżdża się z wyglądem | tylko najnowsze systemy, wymaga nowszej biblioteki Glance; system ogranicza częstotliwość aktualizacji | ❌ |

Zadecydowało to, że główny widżet już używał `previewLayout` — ten sam mechanizm w obu widżetach jest prostszy w utrzymaniu. Oba atrybuty można też **połączyć**: Android 12+ weźmie `previewLayout`, starsze wersje `previewImage`. Dziś na Androidzie 11 i starszych Terminarz nadal pokazuje ikonę.

!!! warning "Sprostowanie do podsumowania z sesji"
    W podsumowaniu padło, że układ podglądu „zawsze odpowiada wyglądowi widżetu”. To nie do końca prawda: widżet jest napisany w Glance (Kotlin), a podgląd to osobny plik XML. Wspólne są tylko pliki drawable i kolory — **układ, teksty i odstępy trzeba pilnować w dwóch miejscach.** Automatycznie zgodny jest dopiero podgląd generowany (trzeci wiersz tabeli).

## Pojęcia do zapamiętania

`appwidget-provider`
:   Plik XML w `res/xml/` opisujący widżet dla systemu: rozmiar, możliwość zmiany rozmiaru, kategoria, podgląd. Wskazuje go `<meta-data>` przy odbiorniku widżetu w `AndroidManifest.xml`.

`previewLayout`
:   Atrybut (Android 12+) wskazujący układ XML, który launcher rozwija **sam, bez uruchamiania aplikacji**, i pokazuje w wyborze widżetów.

`RemoteViews`
:   Widok budowany w jednym procesie (aplikacji), a wyświetlany w innym (launcher). Dlatego dozwolona jest tylko krótka lista klas: m.in. `FrameLayout`, `LinearLayout`, `RelativeLayout`, `GridLayout`, `TextView`, `ImageView`, `Button`, `ProgressBar`. Zwykły `View` czy własne klasy — nie.

`backgroundTint`
:   Atrybut, który przemalowuje tło widoku na podany kolor. Jeden biały kształt (`shape`) + różne `backgroundTint` = wiele kolorowych kafelków bez kopiowania plików.

Glance a XML
:   Glance zamienia kod w Kotlinie na `RemoteViews` w czasie działania aplikacji. Zasoby (`R.drawable.…`, kolory) są wspólne z XML, więc zmiana `widgetrownow.xml` zmienia i widżet, i podgląd.

## Typowe pułapki

- **Użycie niedozwolonego widoku** (np. `<View>` jako separatora, `ConstraintLayout`, `CardView`) — podgląd się nie wyświetli albo launcher pokaże błąd. Separator rób jako `ImageView` lub `FrameLayout` z tłem.
- **Teksty wpisane na sztywno po polsku** — podgląd nie zmieni języka. W prywatnej aplikacji to nic; w publicznej przenieś je do `strings.xml`.
- **Testowanie tylko na jednym urządzeniu** — różne launchery (Pixel, One UI) skalują podgląd inaczej. Sprawdź przy minimalnym i domyślnym rozmiarze.
- **Zapomniany podgląd po zmianie wyglądu** — po każdej większej zmianie w Glance zajrzyj też do `termswidgetpreview.xml`.

## Sprawdź się

<div class="quiz" markdown="0">
<textarea hidden>
[
  {
    "pytanie": "Dlaczego w układzie podglądu nie da się wywołać kodu Kotlina/Glance, który rysuje prawdziwy widżet?",
    "opcje": [
      "Bo launcher rozwija układ statycznie, bez uruchamiania kodu aplikacji",
      "Bo Kotlin nie obsługuje plików XML",
      "Bo Glance działa tylko na Androidzie 8–11"
    ],
    "poprawna": 0,
    "wyjasnienie": "Podgląd ma się pokazać, zanim widżet zostanie dodany — launcher sam rozwija XML i nie uruchamia procesu aplikacji."
  },
  {
    "pytanie": "Na telefonie z Androidem 10 Terminarz ma tylko previewLayout. Co zobaczy użytkownik w wyborze widżetów?",
    "opcje": [
      "Podgląd z układu XML",
      "Ikonę aplikacji",
      "Pusty, przezroczysty prostokąt"
    ],
    "poprawna": 1,
    "wyjasnienie": "previewLayout działa od Androida 12 (API 31). Starsze wersje go ignorują i bez previewImage pokazują ikonę."
  },
  {
    "pytanie": "Który element NIE nadaje się do układu podglądu widżetu?",
    "opcje": [
      "LinearLayout",
      "ImageView",
      "ConstraintLayout"
    ],
    "poprawna": 2,
    "wyjasnienie": "Układ podglądu to RemoteViews — dozwolona jest tylko lista prostych klas. ConstraintLayout do niej nie należy."
  },
  {
    "pytanie": "Po co jeden biały kształt barwiony backgroundTint zamiast osobnego pliku drawable na każdy kolor?",
    "opcje": [
      "Bo backgroundTint jest szybszy w renderowaniu",
      "Żeby nie mnożyć prawie identycznych plików — kształt w jednym miejscu, kolor przy użyciu",
      "Bo w widżetach nie wolno używać kolorowych plików drawable"
    ],
    "poprawna": 1,
    "wyjasnienie": "To zasada DRY w zasobach: zmiana zaokrąglenia czy marginesu kafelka to edycja jednego pliku, a nie pięciu."
  },
  {
    "pytanie": "Zmieniasz w Glance kolejność elementów w karcie lekcji. Co jeszcze musisz zrobić?",
    "opcje": [
      "Nic — podgląd zaktualizuje się sam",
      "Poprawić termswidgetpreview.xml, bo to osobna kopia układu",
      "Przebudować tylko plik termswidgetinfo.xml"
    ],
    "poprawna": 1,
    "wyjasnienie": "Wspólne są drawable i kolory, ale układ podglądu jest napisany osobno w XML. Automatycznie zgodny byłby dopiero podgląd generowany z kodu (Android 15+)."
  }
]
</textarea>
</div>

## Fiszki

<div class="fiszki" markdown="0">
<textarea hidden>
[
  { "przod": "Gdzie launcher szuka podglądu widżetu?", "tyl": "W pliku appwidget-provider (res/xml/…info.xml): atrybuty previewLayout i/lub previewImage." },
  { "przod": "Od której wersji Androida działa previewLayout?", "tyl": "Od Androida 12 (API 31). Starsze używają previewImage albo pokazują ikonę." },
  { "przod": "Co to jest RemoteViews?", "tyl": "Widok budowany w aplikacji, a wyświetlany w innym procesie (launcherze). Dozwolona jest tylko ograniczona lista klas widoków." },
  { "przod": "Co robi android:backgroundTint?", "tyl": "Przemalowuje tło widoku na podany kolor — np. biały kształt na turkusowy kafelek." },
  { "przod": "Co łączy widżet Glance i jego podgląd XML?", "tyl": "Wspólne zasoby: drawable, kolory, wymiary. Układ jest osobny i trzeba go pilnować w dwóch miejscach." },
  { "przod": "previewLayout + previewImage razem — co się stanie?", "tyl": "Android 12+ pokaże układ, starsze wersje obrazek. To najpełniejsze pokrycie." }
]
</textarea>
</div>

## Ćwiczenia z kodem

Pisz w polu edytora i kliknij **Sprawdź**. Szkic zapisuje się sam, więc możesz wrócić później.

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "1. Podgląd na wszystkich wersjach Androida",
  "jezyk": "xml",
  "polecenie": "Dopisz do opisu widżetu oba rodzaje podglądu: układ `@layout/termswidgetpreview` (Android 12+) i obrazek `@drawable/termswidget_preview` (starsze wersje).",
  "dozwolone": ["appwidget-provider"],
  "sprawdzenia": [
    { "opis": "Jest previewLayout wskazujący @layout/termswidgetpreview", "zawiera": "android:previewLayout\\s*=\\s*\"@layout/termswidgetpreview\"" },
    { "opis": "Jest previewImage wskazujący @drawable/termswidget_preview", "zawiera": "android:previewImage\\s*=\\s*\"@drawable/termswidget_preview\"" },
    { "opis": "Rozmiar widżetu bez zmian (minWidth 250dp)", "zawiera": "android:minWidth\\s*=\\s*\"250dp\"" }
  ],
  "podpowiedzi": [
    "Oba atrybuty są w tym samym elemencie `appwidget-provider`, obok `android:minWidth`.",
    "Zasób układu zapisujesz jako `@layout/nazwa`, a obrazek jako `@drawable/nazwa` — bez rozszerzenia .xml ani .png."
  ]
}
</textarea>
<textarea hidden data-pole="start">
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="250dp"
    android:minHeight="180dp"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen" />
</textarea>
<textarea hidden data-pole="rozwiazanie">
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="250dp"
    android:minHeight="180dp"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"
    android:previewLayout="@layout/termswidgetpreview"
    android:previewImage="@drawable/termswidget_preview" />
</textarea>
</div>

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "2. Napraw układ podglądu",
  "jezyk": "xml",
  "polecenie": "Ten fragment podglądu nie wyświetli się w wyborze widżetów. Popraw go tak, żeby używał tylko widoków dozwolonych w RemoteViews, zachował cienką linię oddzielającą (1dp) i żeby kafelek z godziną 8:00 był turkusowy (#26A69A) — bez tworzenia nowego pliku drawable.",
  "dozwolone": ["LinearLayout", "FrameLayout", "TextView", "ImageView"],
  "sprawdzenia": [
    { "opis": "Linia oddzielająca nadal jest (ImageView lub FrameLayout o wysokości 1dp)", "zawiera": "<(ImageView|FrameLayout)\\b[^>]*android:layout_height=\"1dp\"" },
    { "opis": "Kafelek 8:00 nadal używa kształtu @drawable/shape_kafelek", "zawiera": "@drawable/shape_kafelek" },
    { "opis": "Kafelek 8:00 jest barwiony na #26A69A przez backgroundTint", "zawiera": "(android:text=\"8:00\"[^>]*android:backgroundTint=\"#26A69A\")|(android:backgroundTint=\"#26A69A\"[^>]*android:text=\"8:00\")", "flagi": "msi" }
  ],
  "podpowiedzi": [
    "Zwykły `View` nie jest na liście widoków RemoteViews. Zamień go na `ImageView` albo `FrameLayout` z tymi samymi atrybutami.",
    "Kolor dodajesz atrybutem `android:backgroundTint` na tym samym `TextView`, który ma `android:background=\"@drawable/shape_kafelek\"`."
  ]
}
</textarea>
<textarea hidden data-pole="start">
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:orientation="vertical">

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="8:00"
        android:background="@drawable/shape_kafelek" />

    <View
        android:layout_width="match_parent"
        android:layout_height="1dp"
        android:background="#33FFFFFF" />

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="Dyżur · NASTĘPNE" />
</LinearLayout>
</textarea>
<textarea hidden data-pole="rozwiazanie">
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:orientation="vertical">

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="8:00"
        android:background="@drawable/shape_kafelek"
        android:backgroundTint="#26A69A" />

    <ImageView
        android:layout_width="match_parent"
        android:layout_height="1dp"
        android:background="#33FFFFFF" />

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="Dyżur · NASTĘPNE" />
</LinearLayout>
</textarea>
</div>

<div class="zadanie-kod" markdown="0">
<textarea hidden data-pole="opis">
{
  "tytul": "3. Kolor kafelka zależny od rodzaju wpisu",
  "jezyk": "kotlin",
  "polecenie": "W podglądzie kolory są wpisane na sztywno, ale w widżecie kolor zależy od rodzaju wpisu. Napisz funkcję `kolorKafelka`: wpis, który trwa teraz, zawsze ma #26A69A; pozostałe: LEKCJA → #5C6BC0, DYZUR → #FFA726, ZEBRANIE → #AB47BC, ZADANIE → #78909C. Uruchom testy przyciskiem ▶.",
  "podpowiedzi": [
    "Najpierw sprawdź `trwa` — jeśli true, od razu zwróć turkus.",
    "Dla reszty użyj `when (rodzaj) { Rodzaj.LEKCJA -> \"#5C6BC0\" ... }`. Kompilator pilnuje, żebyś obsłużył każdy wariant enuma."
  ]
}
</textarea>
<textarea hidden data-pole="start">
enum class Rodzaj { LEKCJA, DYZUR, ZEBRANIE, ZADANIE }

fun kolorKafelka(rodzaj: Rodzaj, trwa: Boolean): String {
    // TODO: zwróć kolor w formacie "#RRGGBB"
    return ""
}
</textarea>
<textarea hidden data-pole="testy">
import org.junit.Assert.assertEquals
import org.junit.Test

class KolorKafelkaTest {
    @Test fun trwajacyWpisJestTurkusowy() {
        assertEquals("#26A69A", kolorKafelka(Rodzaj.DYZUR, trwa = true))
        assertEquals("#26A69A", kolorKafelka(Rodzaj.LEKCJA, trwa = true))
    }

    @Test fun kolorySpoczynkowe() {
        assertEquals("#5C6BC0", kolorKafelka(Rodzaj.LEKCJA, trwa = false))
        assertEquals("#FFA726", kolorKafelka(Rodzaj.DYZUR, trwa = false))
        assertEquals("#AB47BC", kolorKafelka(Rodzaj.ZEBRANIE, trwa = false))
        assertEquals("#78909C", kolorKafelka(Rodzaj.ZADANIE, trwa = false))
    }
}
</textarea>
<textarea hidden data-pole="rozwiazanie">
enum class Rodzaj { LEKCJA, DYZUR, ZEBRANIE, ZADANIE }

fun kolorKafelka(rodzaj: Rodzaj, trwa: Boolean): String {
    if (trwa) return "#26A69A"
    return when (rodzaj) {
        Rodzaj.LEKCJA -> "#5C6BC0"
        Rodzaj.DYZUR -> "#FFA726"
        Rodzaj.ZEBRANIE -> "#AB47BC"
        Rodzaj.ZADANIE -> "#78909C"
    }
}
</textarea>
</div>

## Ćwiczenia w projekcie

1. **Łatwe** — Zmień w `termswidgetpreview.xml` kolor kafelka „TERAZ” przez sam `backgroundTint` i sprawdź na emulatorze (Android 12+), że w wyborze widżetów widać nowy kolor. Nic poza tym atrybutem nie powinno się zmienić.
2. **Średnie** — Dodaj Terminarzowi `android:previewImage`: zrób zrzut widżetu na emulatorze, przytnij go, zapisz jako `res/drawable-nodpi/termswidget_preview.png` i sprawdź na emulatorze z Androidem 11, że zamiast ikony widać obrazek.
3. **Trudniejsze** — Sprawdź w dokumentacji Glance, jak działa podgląd generowany z kodu (Android 15+). Zapisz w notatce: jaka wersja Glance jest potrzebna, jaką metodę trzeba nadpisać i kiedy aplikacja powinna zaktualizować podgląd. Oceń, czy w LessonFlow opłaca się go dodać obok `previewLayout`.

??? tip "Podpowiedź do ćwiczenia 2"
    Zrzut zrób przy domyślnym rozmiarze widżetu, z ciemnym i jasnym motywem — wybierz ten, który lepiej wygląda na obu tłach wyboru widżetów. `drawable-nodpi` sprawia, że system nie skaluje obrazka „na gęstość ekranu”.

??? tip "Podpowiedź do ćwiczenia 3"
    Zacznij od drugiego linku w „Do poczytania”. Zwróć uwagę, że system nie prosi aplikacji o podgląd — to aplikacja sama decyduje, kiedy go wysłać (np. przy pierwszym uruchomieniu albo po zmianie planu).

## Do poczytania

- [Android Developers — Add previews to your widget picker](https://developer.android.com/develop/ui/views/appwidgets/previews) — wszystkie trzy rodzaje podglądu: generowany (Android 15+), `previewLayout` (12–14), `previewImage` (starsze).
- [Android Developers — Generated previews w Glance](https://developer.android.com/develop/ui/compose/glance/generated-previews?hl=pl) — `providePreview`, `setWidgetPreviews`, limit ok. 2 wywołań na godzinę.
