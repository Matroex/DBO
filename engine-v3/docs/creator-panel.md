# Panel Twórcy — instrukcja właściciela

## Wejście
- Z gry: konto z rolą admin → menu **GM** → **Kreator zawartości gry ↗**. Kreator otwiera się w nowej karcie przeglądarki.
- Bezpośrednio: `https://TWOJA-DOMENA/creator` (lokalnie `http://localhost:3000/creator`).
- Kreator ma własne logowanie (podajesz login i hasło także wtedy, gdy jesteś zalogowany w grze). Po odświeżeniu karty trzeba zalogować się ponownie.
- Rolę admin nadaje się raz: `docker compose --profile staging exec engine node tools/grant-admin.mjs LOGIN`.
- Cały kreator (podgląd, szkice, grafiki, publikacja) jest tylko dla roli admin. Rola GM daje w grze narzędzia postaci, bez kreatora. Pilnuje tego serwer.

## Układ panelu
- Po zalogowaniu otwiera się **Start** z dużymi kafelkami „Co chcesz zrobić?”.
- Menu po lewej: **Mapy**, **Questy i dialogi**, **Potwory i bossowie**, **Przedmioty na mapie**, **Przedmioty**, **Publikacja**. Reszta jest w zwijanych grupach **Kowal i postać** oraz **Dla zaawansowanych**.
- Mapy, przedmioty, postacie, potwory i łupy wybiera się z obrazków.
- Pasek u góry mówi, czy tylko oglądasz, czy edytujesz szkic.
- Strona nie pokazuje okienek przeglądarki. Zwykłe usuwanie działa od razu i cofa je Ctrl+Z. Czynności nie do cofnięcia (np. publikacja) wymagają drugiego kliknięcia: przycisk zmienia się na „Na pewno?”. Wyjątek: ostrzeżenie przy zamykaniu karty z niezapisaną pracą.

## Jednorazowo po aktualizacji kodu
Panel wymaga nowego obrazu i migracji `108_content_release`. To zwykłe wydanie kodu: zrób kopię bazy (niżej) i sprawdź [kroki aktualizacji przy zatrzymanej grze](online.md#aktualizacja-do-migracji-224-przy-zatrzymanej-grze), a potem w katalogu `engine-v3`:

```
docker compose --profile staging up -d --build --wait
```

Dalsza edycja zawartości nie wymaga Gita, przebudowy ani restartu.

## Pierwsza publikacja
1. Zrób kopię bazy.
2. Otwórz kreator → **Rozpocznij edycję** (tworzy szkic).
3. Zmień jedną małą rzecz, np. opis przedmiotu, i zapisz.
4. Zakładka **Publikacja** → **Sprawdź i porównaj**. Przeczytaj listę zmian i wpływ na rozpoczęte misje. Wydanie bierze tylko zapisane zmiany: przy niezapisanej mapie panel każe najpierw zapisać. Gdy nie masz otwartego szkicu (np. po publikacji), ten przycisk sam otwiera ostatni aktualny albo tworzy nowy.
   Przy pierwszym wydaniu mogą się pojawić „nowe” pozycje `combat_rules`: to zapisane wartości, których gra używała dotąd z kodu.
5. **Opublikuj wydanie**. Gracze widzą je od razu (otwarty ekran po odświeżeniu).
6. Gdy coś jest nie tak: w historii wybierz poprzednią wersję i przywróć.

## Mapy
Zakładka **Mapy** to kreator z narzędziami jak na `main`. Działy kreatora przełącza menu panelu po lewej.

### Edycja mapy, która jest w grze
1. Kliknij jej miniaturę po lewej. **☰ Lista map** i **⛶ Większa plansza** dają więcej miejsca, **✋ Przesuwaj widok** (lub spacja) przeciąga widok, **➖ / ➕** zmienia powiększenie. Questy tej mapy są w przyciskach nad planszą.
2. Przesuwanie: narzędzie **Wybierz / przesuń** i przeciągnięcie. Prawy przycisk usuwa, Ctrl+Z cofa.
3. Wygląd NPC lub obiektu: zaznacz → **Zmień grafikę** → kliknij w bibliotece po prawej.
4. Rysowanie: palety terenu i obramowań po prawej. Na mapach z obrazkiem w tle kafelki są tylko wyglądem, przejścia blokuje narzędzie **Kolizja**.
5. Quest: zaznacz NPC → **Edytuj dialogi i quest** albo **+ Nowy quest dla tej postaci**.
6. Expowisko i boss: postaw znacznik, a przeciwników ustaw w dziale **Moby i bossowie**.

Tego, co jest namalowane na obrazku tła (drzewa, domy), nie da się przesuwać. Można to zamalować, przykryć obiektem, wgrać nowy obrazek albo przejść na kafelki.

### Nowa mapa
**+ Nowa mapa** nad listą: nazwa, wymiary, teren, opcjonalnie **Portal wejściowy z mapy** (tworzy portale w obie strony; potem przesuń je w wybrane miejsca).

### Zapis i publikacja
- **Mapy** zapisuje przycisk **Zapisz mapy** na dole. Questy, przeciwnicy i przedmioty mają własne **Zapisz** (szkic treści).
- Publikuj razem: **Publikacja** → zaznacz mapy → sprawdź → opublikuj. Całość wchodzi w jednej transakcji albo wcale.
- Wydanie jest odrzucane, jeśli usunęłoby mapę z graczami albo zablokowało miejsce, w którym stoją, także punkt startowy mapy. Powód pokazuje **Dla zaawansowanych → Kontrola map → Sprawdź szkic przed publikacją**.
- Mapy działającej już w grze nie można usunąć. Nową, jeszcze nieopublikowaną, można.

## Co dzieje się z graczami przy publikacji i przywróceniu
| Rzecz | Zachowanie |
| --- | --- |
| Ekwipunek, poziomy ulepszeń, waluty, plany i chipy na egzemplarzu | zostają bez zmian |
| Nazwa, grafika, statystyki bazowe, reguły sprzedaży | liczone z aktywnego katalogu, więc zmieniają się u wszystkich |
| Rozpoczęta misja | kończy się na wersji, w której ją przyjęto; nagroda raz |
| Trwająca walka i zapisany turniej | kończą się na swojej wersji |
| Otwarte okno kowala ze starą ceną | serwer odrzuca starą wycenę, gracz odświeża |
| Przywrócenie wersji bez przedmiotu, który gracz już ma | przedmiot zostaje jako wycofany |
| Przywrócenie wersji sprzed łowienia | zostają obecne zasady łowienia i przedmioty, które dają |
| Przywrócenie wersji sprzed nowej mapy | mapa zostaje (silnik nie usuwa map), znikają prowadzące do niej portale i misje z jej NPC |

Przywracając wersję zostaw zaznaczone „Przywróć też mapy”. Sama treść zostanie odrzucona, jeśli osierociłaby NPC lub portal.

## Granice (zmiana wymaga wydania kodu)
- Misje są liniowe: brak rozgałęzień.
- Widoczności NPC i obiektów nie da się uzależnić od misji; warunki mają portale i same misje.
- Nieudane wytwarzanie lub ulepszenie zabiera koszt i materiały; innych skutków porażki silnik nie ma.
- Zaszyte w kodzie: poziom przekucia 9, domyślne materiały progów (można nadpisać w recepturze), punkt startowy nowej postaci, parametry Wieży, stare punkty rozmów części misji (zastępuje je ustawienie punktu etapu).
- Nowe typy mechanik i efektów.
- Map działających w grze nie można usuwać.
- Kreator map nie ma z `main`: 20 proceduralnych szablonów lokacji (są jednolite tereny), ręcznego układania kafli obramowania, odbicia lustrzanego grafik, testu questa od początku i eksportu ZIP, questów na obiektach dekoracyjnych (zamień obiekt na NPC).

## Kopia i przeniesienie na inny hosting
Baza zawiera konta, postacie, postępy, szkice, wszystkie wersje, wgrane grafiki PNG i avatary graczy (tabela `character_avatars`; gracz wgrywa PNG 170×170 klikając kwadrat obok nicku albo w „Profil Postaci”). Oryginalne grafiki i dane gry są w repozytorium (`assets/`, `data/`). Poniższe polecenia działają tak samo w PowerShell i w Linuksie; nie przekierowuj dumpa znakiem `>`, bo PowerShell 5 uszkadza pliki binarne.

### 1. Kopia na obecnym komputerze (katalog `engine-v3`)
```
docker compose --profile staging exec -T postgres pg_dump -U dboidle -d dboidle -Fc -f /tmp/dboidle.dump
```
```
docker compose --profile staging cp postgres:/tmp/dboidle.dump dboidle.dump
```
Plik zawiera dane kont: przechowuj go poza Gitem i przenoś szyfrowanym kanałem (np. `scp`).

### 2. Próbne odtworzenie na nowym hoście (ruch nadal idzie na stary)
Sklonuj repozytorium w tym samym commicie, w `engine-v3/.env` ustaw `POSTGRES_PASSWORD` i na czas próby `DBO_PUBLIC_HOST=localhost`.
```
docker compose -f compose.online.yaml up -d --wait postgres
```
```
docker compose -f compose.online.yaml cp dboidle.dump postgres:/tmp/dboidle.dump
```
```
docker compose -f compose.online.yaml exec -T postgres pg_restore -U dboidle -d dboidle --exit-on-error --single-transaction /tmp/dboidle.dump
```
```
docker compose -f compose.online.yaml up -d --build --wait
```

### 3. Sprawdzenie przed przełączeniem
- `curl -k https://localhost/api/v1/ready` → `{"status":"ready"}`.
- Z własnego komputera: `ssh -L 8443:127.0.0.1:443 użytkownik@nowy-host`, potem `https://localhost:8443/play` (ostrzeżenie o lokalnym certyfikacie jest tu normalne).
- Zaloguj się, sprawdź postać, ekwipunek, pozycję, misje; w Panelu Twórcy: historię, szkice i wgrane grafiki.
- Porównaj liczności na obu bazach:
```
docker compose -f compose.online.yaml exec -T postgres psql -U dboidle -d dboidle -c "SELECT (SELECT count(*) FROM accounts) konta,(SELECT count(*) FROM characters) postacie,(SELECT count(*) FROM inventory_items) przedmioty,(SELECT count(*) FROM content_revisions) wersje,(SELECT count(*) FROM custom_game_assets) grafiki"
```

### 4. Przełączenie
1. Zapowiedz przerwę i zatrzymaj grę na starym komputerze: `docker compose --profile staging stop engine`.
2. Zrób świeżą kopię (krok 1).
3. **Tylko na nowym hoście** usuń próbne dane: `docker compose -f compose.online.yaml down -v`.
4. Powtórz krok 2 ze świeżą kopią i właściwą domeną w `DBO_PUBLIC_HOST`, skieruj DNS na nowy host.
5. Sprawdź `https://TWOJA-DOMENA/api/v1/ready` i logowanie.
6. Starego wolumenu nie usuwaj. Powrót przez DNS jest bezstratny tylko dopóki nikt nie grał na nowym hoście.

Na hoście produkcyjnym nigdy poza krokiem 3 nie używaj `down -v`.
