# Badanie nowego pomysłu

Dla nowej prośby lub pomysłu, którego skutków nie widać z kodu: balans, ekonomia, nowa mechanika, wybór podejścia technicznego. Zwykły błąd idzie playbookiem `bug-fix` i tego nie potrzebuje.

1. **Zapisz pytanie** i jaki wynik zmieniłby decyzję.
2. **Zderz z tym, co ustalone:** [GLOSSARY.md](../../GLOSSARY.md), [ADR](../adr/), [niezmienniki](../../engine-v3/docs/invariants.md), [zasady decyzji](principles.md), [cele](goals.md). Sprzeczność nazwij wprost.
3. **Sprawdź premisę:** czy problem istnieje dziś w kodzie? Odtwórz go albo zmierz, zanim zaproponujesz rozwiązanie (pstack `principle-attack-the-premise`, `how`, `why`).
4. **Zrób najmniejszy eksperyment** na prawdziwym kodzie gry, nie na jego opisie: walka przez symulator `engine-v3/tools/balance-*.mjs`, dane na jednorazowej bazie (`npm run test:db`), równoległe operacje przez `verify-dbo-races`, ekran przez `verify-dbo-engine`. Zmierz przed i po.
5. **Oddaj wynik:** co proponujesz, liczby, cena, czego nie zmierzono i jak odtworzyć pomiar. Dłuższy raport idzie do `docs/raporty/`, krótki do komentarza zadania.

Zmiana zasad gry, ekonomii lub mechaniki czeka na akceptację właściciela: to samo zadanie przechodzi przez [Do akceptacji](issue-tracker.md). Wybór techniczny Worker rozstrzyga sam i zapisuje w PR, a gdy kod go nie tłumaczy, w ADR.
