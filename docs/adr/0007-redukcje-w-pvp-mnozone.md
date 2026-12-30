# 0007. W PvP redukcje ze źródeł mnożą się, zamiast się sumować

Data: 2026-12-28. Status: przyjęte, rozszerzone na wszystkie tryby przez [0021](0021-redukcje-mnozone-wszedzie.md). Zadanie [46b].

## Kontekst

Sumowane redukcje dochodziły do 100% i więcej (w buildach symulatora ponad 200% redukcji statystyk i do 300% redukcji obrażeń), więc przeciwnik zostawał z zerem. Pierwszą próbę balansu (malejące redukcje, limit obrażeń w turze, utrata życia) właściciel odrzucił i cofnął.

## Decyzja

W PvP każde źródło działa na to, co zostało po poprzednich: `zostaje = (1−a)×(1−b)×…`. Dotyczy redukcji statystyk i ataku wroga (`enemy…`, także `enemyDefensePct` i `enemyCurrentHpPct`), redukcji od rasy, obrażeń i broni, redukcji technik, redukcji krytyków, dodatkowej redukcji technik i przebicia pancerza, także przebicia z techniki i z włączonej formy (decyzja właściciela; `resolveTurn` rozpoznaje to po `stacked`, więc poza PvP nadal liczy się wyższe z dwóch).

Źródłem jest jedna mapa statystyk: przedmiot (baza, znaki sprzętu i zwoje jednego klucza razem), każdy Znak, każdy bonus setu, tytuły, medale, seria, każda energia w Kuli KI i statystyki własne postaci. Różne redukcje z jednego przedmiotu (od rasy, obrażeń, broni) też mnożą się między sobą. Łączenie robi `buildDuelParticipant` przy zbieraniu (`stacked`, domyślnie w trybie `pvp`), a do `resolveHit` trafia już wynikowy procent.

Tryby PvP, wszystkie przez `buildDuelParticipant`: Arena, pojedynek na mapie PvP, walka o Smoczą Kulę i turniej (`resolveRecordedDuel` / `tournament-bracket`), oraz podbój planet gildia kontra gildia (`squadParticipants`). NPC dopełniający drabinkę turnieju (`tournament-bracket.mjs`) liczą się jak w PvP. Sumowanie zostaje w walkach z mobami i bossami, w fabule, przy boss kwatery i przy obrońcy NPC planety.

Bez zmian: premie, wzór obrony, redukcja z inteligencji i łączny limit 80% redukcji technik (inteligencja z dodatkową), „redukcja szansy na krytyk” i „wzmocnienie pancerza” (odejmują punkty), szanse (unik, ogłuszenie, krwawienie).

## Skutki

- Ekran Statystyki pokazuje „Redukcja pancerza wroga” i „Redukcja obrażeń krytycznych” jako sumę; w PvP wynik jest niższy.
- Uczestnicy turnieju zapisani przed zmianą liczą się po nowemu: zapisany ekwipunek ma źródła osobno, poza energiami Kuli KI, które w starym zapisie są jedną mapą.
- Procent jest liczbą zmiennoprzecinkową: kilkanaście źródeł blisko 100% zaokrągliłoby się do 100%. Przy wartościach z gry to nieosiągalne.
