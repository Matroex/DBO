# [57f] Karty: walka w oknie, większe karty, cmentarze
Harness: engine-v3/test/card-table.test.mjs
Nauka: w oknie modalnym duch przeciągania i animacje muszą być dziećmi okna, bo to, co leży w body, jest pod nim.

## Zrobione
- Walka toczy się w oknie nad grą (na telefonie pełny ekran). „Zwiń” i Escape tylko chowają okno; wraca się przyciskiem w zakładce „Graj”.
- Szukanie przeciwnika z licznikiem i „Anuluj” istniało wcześniej; bez zmian.
- Mana pokazuje karty z ilustracją, karty na polu i w ręce są większe; przy dużej manie karty zachodzą na siebie.
- Rewersy tarcz, talii i ręki przeciwnika są większe.
- Cmentarz pokazuje ostatnią kartę na wierzchu; kliknięcie otwiera cmentarze obu graczy.
- Strefy nie trzymają się już ramek grafiki `pole-bitwy` (w ramkach karty były za małe): tło pod polami bitwy to środek grafiki, jak wcześniej na telefonie w pionie.

## Sprawdzone
- `npm test` (testy zamykania okien, fokusu cmentarza i panelu tury padają po usunięciu zabezpieczeń).
- 13 many na telefonie: napisy nie przebijają; nic ze stołu nie wychodzi nad przyklejoną rękę (375×812, 375×667, 360×640, 667×375, 1280×800).
- Przeglądarka, partia dwóch graczy: 1280×800 (szukanie, anulowanie, atak przeciąganiem, cmentarze, zwinięcie), 375×812 i 812×375 (układ, cmentarze).

## Zostało
- Dotyk na prawdziwym telefonie i tryb ograniczonego ruchu niesprawdzone.
- Właściciel ogląda zrzuty przed merge'em.
