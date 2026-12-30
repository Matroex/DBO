# [T-016] Redukcje mnożą się też przeciw potworom, bossom i w fabule
Harness: docs/adr/0021-redukcje-mnozone-wszedzie.md, docs/adr/0007-redukcje-w-pvp-mnozone.md, engine-v3/test/pvp-stacking.test.mjs
Nauka: redukcje i przebicie łączy tylko `stackedBonus` (przebicie i redukcję krytyków już w `combatBonuses`). Kto czyta redukcję z `p.equipment`, nie używa `sumEquipment`.
Zrobione: jeden wzór dla mapy, World Bossa, bossów grupowych, Wież, fabuły, obrońcy NPC, ekranu Statystyki i Bazy wiedzy; usunięte rozróżnienie `stacked`. Redukcja obrażeń od mobów i od bossów też się mnoży (decyzja właściciela), limit 50% przeciw bossom bez zmian. Nie sprawdzone w przeglądarce.
