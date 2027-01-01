# [L19] [L22] Licznik walk areny i zapis questów po turnieju
Harness: engine-v3/test/arena-daily-count-db.integration.mjs, engine-v3/test/tournament-hunter-db.integration.mjs
Nauka: warunek na dzień pisz jako zakres na `started_at`, nie rzutowanie kolumny na datę, inaczej indeks nie zawęża odczytu. Wynik zebrany w pętli zapisuj raz na postać z `amount`.

Zrobione:
- L19: `arena-selection.mjs` liczy dzisiejsze walki zakresem od północy do północy w Warszawie. Wartość bez zmian, także w dobach 23 i 25 godzin.
- L22: `tournament-settlement.mjs` woła `recordHunterProgress` raz na gracza. Kule (`recordOrbDuel`) bez zmian, zgodnie z zadaniem.

Sprawdzone (oba testy padają na starym kodzie):
- L19, 3010 innych walk postaci: przed Seq Scan i 3010 odrzuconych wierszy (0,497 ms), po Index Only Scan i 0 odrzuconych (0,016 ms). Po jednym przebiegu, lokalnie.
- L22, 32 graczy: UPDATE questów łowcy 31 → 16, postęp i limit celu takie same.

Zostało: kule bez pomiaru.
