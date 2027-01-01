# [T-081] Publikacja treści nie odrzuca przeniesionych stosów w poczcie
Harness: engine-v3/test/bag-tabs-db.integration.mjs
Nauka: nowy kształt załącznika poczty (`attachment.rows`) trzeba sprawdzić we wszystkim, co czyta `character_mail`, nie tylko w odbiorze; audyt przed publikacją miał własny limit 4000.
Po migracji 240 stosy ponad 4000 leżą na poczcie jako jedna przesyłka z `rows` i blokowały publikację („invalid_quantity”). Limit 4000 w `auditPersistedItems` pomija teraz takie przesyłki, jak odbiór; zwykła przesyłka ponad 4000 dalej jest odrzucana. Test pada bez poprawki. Migracja 240 bez zmian.
