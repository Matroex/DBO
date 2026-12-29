# [M21] Odczyty questów bez blokady postaci

Harness: engine-v3/test/quest-reads-db.integration.mjs, engine-v3/test/dragon-balls-db.integration.mjs, engine-v3/test/final-forms-db.integration.mjs

Nauka: `list`, `catalog`, `pickups` i `techniques` czytają w transakcji `REPEATABLE READ READ ONLY`, bez `FOR UPDATE`. Odczyt, który musi coś zapisać (otwarcie przedłużonego questa, ułożenie Smoczej Kuli), najpierw to sprawdza i dopiero wtedy idzie pod blokadą postaci. Nowy zapis w którymś z nich potrzebuje takiego samego sprawdzenia, inaczej baza go odrzuci.

Otwarcie przedłużonego questa nie jest przypięte do publikacji, tylko do warunku „jest co otworzyć”: obejmuje też ukończenie starej wersji już po publikacji. Bez migracji i bez stanu w pamięci procesu.

## Pomiar

`list` + `catalog` + `pickups` równolegle, 20 questów w toku, kule ułożone, jednorazowy PostgreSQL. 5 przebiegów na stronę, na przemian; mediana median (zakres).

| | przed | po |
| --- | --- | --- |
| same odczyty (200 odświeżeń) | 94 ms (81–114) | 41 ms (31–42) |
| blokada postaci trzymana 500 ms (20 odświeżeń) | 601 ms (585–620) | 37 ms (30–44) |
| zapytania zapisujące na odświeżenie | 2 (UPDATE bez skutku) | 0 |
| `FOR UPDATE` na odświeżenie | 3 | 0 |

## Zrobione i sprawdzone

- `npm test`, całe `npm run test:db` (169/169), wyścigi `verify-dbo-races` 16/16 (nie obejmują nagród z questów; te sprawdza `quest-reads-db`, 12 rund).
- Po usunięciu kolejno: `REPEATABLE READ`, sprawdzenia przedłużenia, odczytu bez blokady i układania kul, pada co najmniej jeden test.
- W `final-forms-db` zmieniona tylko atrapa transakcji w teście: każde `BEGIN` (także z trybem odczytu) zamienia na punkt zapisu. Asercje bez zmian.
- Przeglądarka: rejestracja, postać, oferta questa na mapie, przyjęcie, dziennik misji, Techniki; po zatwierdzeniu map pierwszy odczyt ułożył 7 kul.
- Nie sprawdzone w przeglądarce: ponowne otwarcie przedłużonego questa (tylko test bazy).

## Zostało

Gdy żadna mapa nie ma zatwierdzonej geometrii (świeża baza), kul nie da się ułożyć i `pickups` za każdym razem idzie pod blokadę, jak przed zmianą.

## Po recenzji (7/10)

- Katalog misji wyprzedzał rozliczenie ducha, bo nie czeka już na blokadę postaci. To samo dotyczyło treningu z kolejką (`GET /training`). `api.load()` czyta teraz świat po obu rozliczeniach; używa go `refresh()` i odpytywanie po walce.
- Lekcja: zdjęcie blokady z odczytu zdejmuje też ukrytą kolejność między równoległymi żądaniami klienta. Pilnuje tego test „a screen load shows the rewards that pending settlements have just made ready” w `quest-reads-db`.
- Dodane testy na `READ ONLY` i na blokadę w `locked()` (oba padają po usunięciu zabezpieczenia).
- Koszt: odświeżenie ekranu jest dłuższe o mniej więcej jeden obieg do serwera (mediana: 0 ms sieci 70 → 70 ms, 40 ms 156 → 190 ms, 100 ms 270 → 368 ms).
- Przeglądarka: po zakończonej nauce ducha stary klient pokazywał „0/1”, nowy „1/1” i „Wróć do Genialnego Żółwia”. Trening z kolejką sprawdzony tylko testem.
