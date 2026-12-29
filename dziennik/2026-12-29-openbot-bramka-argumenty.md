# Bramka scalania przyjmuje tylko dokładne polecenie

Harness: engine-v3/tools/merge-gate.mjs, engine-v3/tools/merge-gate.test.mjs, docs/agents/orchestration.md, docs/adr/0014-kolejka-recenzji.md
Nauka: `merge-gate.mjs <nr> --review` szło ścieżką scalania; inny układ argumentów jest teraz odrzucany, a test pilnuje, że `merge()` wymaga oceny.

- Zrobione: dwie uwagi medium z recenzji #143 i dwa doprecyzowania tekstu.
