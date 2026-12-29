# [M25] loadBagRows szuka definicji tylko w opublikowanej i podanej rewizji
Harness: engine-v3/test/inventory-bag-revisions-db.integration.mjs
Nauka: `r.status='published' OR x.revision_id=$2` po JOIN nie zawęża pierwszej kolumny klucza `(revision_id,kind,definition_id)`, więc przy podanym `$2` Postgres sprawdzał każdą rewizję dla każdego przedmiotu. Najpierw id rewizji, potem `revision_id=ANY(...)`. Pierwszeństwo (opublikowana, potem `$2`) pilnuje nowy test.

Pomiar lokalny (postgres:17 po migracjach: 131 rewizji, 100 przedmiotów w plecaku, mediana z 20 przebiegów na przemian): `$2` = opublikowana 46,5 ms → 1,8 ms, `$2` = szkic 49,6 ms → 2,5 ms, bez `$2` 2,8 ms → 2,1 ms (rozrzuty się nakładają, bez różnicy). EXPLAIN dla podanej rewizji: bufory 44791 → 411, wejścia w indeks definicji 13100 → 100.

Sprawdzone: wynik starego i nowego zapytania identyczny w 132 wywołaniach (`null` i każda rewizja, 132000 wierszy); test pada po odwróceniu kolejności. Transakcje i blokady bez zmian. Bez sprawdzenia w przeglądarce (brak widocznej zmiany) i bez pomiaru na produkcji.
