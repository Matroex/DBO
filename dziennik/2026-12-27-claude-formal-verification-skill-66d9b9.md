# [bez nr] Weryfikacja wyścigów: przedmioty i złoto przy równoległych operacjach
Harness: .claude/skills/verify-dbo-races/SKILL.md, .claude/skills/verify-dbo-races/races.mjs, docs/adr/0004-wyscigi-na-prawdziwym-kodzie.md
Nauka: po zmianie targu, magazynu, poczty, ekwipunku, portfela albo ich blokad uruchom skill verify-dbo-races; każda operacja zaczyna od blokady wiersza postaci i tego nie wolno zgubić.
Zrobione: eksplorator przeplotów zapytań SQL na prawdziwym kodzie i jednorazowym PostgreSQL, 15 scenariuszy par operacji. Na commicie 96cea693 żaden nie łamie obietnicy (limit 2 wywłaszczeń: 4143 przeploty, 452 s). Sprawdzone, że wykrywa usunięcie blokad w `changeMarket` i blokady konta w magazynie. Poza zakresem: lista w `SKILL.md`. Nie jest w CI. Kodu gry nie zmieniano.
