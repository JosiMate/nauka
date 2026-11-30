# Synchronizacja postępu — Google Apps Script

Kod `Kod.gs` to mały serwer synchronizacji. Działa na koncie Google właściciela,
dane trzyma we właściwościach skryptu (bez dostępu do Dysku i Gmaila).

## Wdrożenie (raz)

1. script.google.com → **Nowy projekt**, nazwa: „Nauka — synchronizacja”.
2. Wklej zawartość `Kod.gs` w miejsce przykładowego kodu, zapisz.
3. **Ustawienia projektu** (koło zębate) → **Właściwości skryptu** → dodaj
   `HASLO` = długie losowe hasło (min. 24 znaki).
4. **Wdróż → Nowe wdrożenie** → typ **Aplikacja internetowa**:
   - Wykonaj jako: **Ja**
   - Kto ma dostęp: **Każdy**
5. Zatwierdź uprawnienia (Google zapyta tylko o uruchamianie skryptu).
6. Skopiuj **adres URL aplikacji internetowej** (kończy się na `/exec`).
7. Na stronie: **Ustawienia** → wklej adres i hasło → **Połącz**.
   To samo na każdym urządzeniu.

## Po zmianie kodu

**Wdróż → Zarządzaj wdrożeniami** → ołówek → Wersja: **Nowa wersja** → Wdróż.
Adres `/exec` się nie zmienia.

## Bezpieczeństwo

Adres i hasło są tylko w przeglądarkach urządzeń, nie w repozytorium.
Kto zna oba, może czytać i zmieniać postęp (nic więcej — skrypt nie ma
innych uprawnień). Zmiana hasła: zmień `HASLO` we właściwościach i wpisz
nowe na urządzeniach.
