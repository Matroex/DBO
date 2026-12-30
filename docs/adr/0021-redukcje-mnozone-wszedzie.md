# 0021. Redukcje ze źródeł mnożą się w każdym trybie

Data: 2026-12-30. Status: przyjęte. Zadanie [T-016]. Zmienia [0007](0007-redukcje-w-pvp-mnozone.md).

## Kontekst

Po [46b] redukcje mnożyły się tylko w PvP. Przeciw potworom, bossom i w fabule nadal się sumowały, więc pięć elementów po −20% statystyk zostawiało wrogowi zero, a redukcja obrażeń 180% dawała nietykalność. Właściciel 2026-12-30: „przeciwko potworom, bossom i fabule też to tak działało wszystko”.

## Decyzja

Wszystko, co 0007 wymienia dla PvP, mnoży się tak samo we wszystkich walkach: potwory i bossy na mapie, World Boss, bossowie grupowi i gildyjni, Wieża Mocy, Wysoka Wieża, fabuła, obrońca NPC planety. Dotyczy to też przebicia z techniki i z włączonej przemiany, w obu silnikach (turowym i świata). Jeden wzór: `stackedBonus` w `engine-v3/src/domain/equipment-bonuses.ts`.

`combatBonuses` sam mnoży źródła przebicia pancerza i redukcji krytyków, więc walka i ekran Statystyki biorą tę samą liczbę. World Boss, który jest wzmocnioną kopią postaci, dostaje redukcje i przebicie liczone tak samo.

Tak samo mnożą się źródła `monsterDamageReductionPct` i `bossDamageReductionPct`, choć w PvP ich nie ma (właściciel 2026-12-30: „Tak, mnożyć”). Limity przeciw bossom bez zmian: od bossów najwyżej 50%, razem z redukcją od potworów najwyżej 50%.

Bez zmian: „redukcja szansy na krytyk” i „wzmocnienie pancerza” (odejmują punkty), premie, redukcja z inteligencji i łączny limit 80%. `techniqueCriticalReductionPct` nadal działa tylko w PvP.

## Skutki

- Postacie z dużą redukcją dostają od potworów i bossów więcej obrażeń niż dotąd; kto miał 100% i więcej, przestaje być nietykalny.
- Redukcja i przebicie z kilku źródeł są niższe od dawnej sumy także poniżej 100%.
- Kilka źródeł nie daje już nietykalności na moby. Daje ją tylko jeden element mający sam 100%; w treści gry takiego nie ma, ale kreator na to pozwala.
- Dodatkowa redukcja technik (np. z butów) w PvM tnie resztę po inteligencji, zamiast dodawać punkty.
