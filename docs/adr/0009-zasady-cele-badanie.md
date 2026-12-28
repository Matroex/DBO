# 0009. Zasady decyzji, cele i badanie pomysłów jako dokumenty w `docs/agents/`

Data: 2026-12-28. Status: proponowane.

## Kontekst

Użytkownik chce w DBO odpowiedników trzech skilli opisanych przez autorkę pstack (`design-principles`, `project-goals`, `empirical-research`), żeby agenci częściej rozstrzygali sami. DBO miało część zasad w `AGENTS.md`, ADR i niezmiennikach, nie miało celów ani mierników, a sposób badania pomysłu było widać tylko po raportach balansu.

## Decyzja

[principles.md](../agents/principles.md), [goals.md](../agents/goals.md) i [research.md](../agents/research.md). Zawierają tylko to, czego nie ma gdzie indziej. Cele obowiązują tylko w częściach, o których zdecydował właściciel.

## Odrzucone

- Skille w `.claude/skills/`: zespół czyta `AGENTS.md` i linki z niego, a skill Claude Code nie ładuje się każdemu agentowi.
- Przeniesienie zasad z ADR i niezmienników do jednego pliku: dwa miejsca z tą samą regułą się rozjeżdżają.

## Skutki

Żadna bramka nie pilnuje treści tych plików; pilnują ich review i przegląd tygodniowy.
