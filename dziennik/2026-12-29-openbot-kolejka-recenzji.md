# Recenzja po jednym PR i tylko na aktualnym head

Harness: AGENTS.md, docs/adr/0014-kolejka-recenzji.md, docs/adr/0011-recenzja-bez-powtorek.md, docs/agents/orchestration.md, engine-v3/tools/merge-gate.mjs, engine-v3/tools/merge-gate.test.mjs
Nauka: ocena dana za wcześnie się marnuje; przed rundą `merge-gate.mjs --review <nr>`, a następny PR dociąga bazę dopiero po scaleniu poprzedniego.

- Zrobione: tryb `--review` (warunki scalenia bez oceny), kolejka recenzji, krótsza powtórka także dla PR-ów zmieniających istniejące testy.
- Bez skryptu: kolejność w kolejce i wybór między powtórką a pełną rundą.
