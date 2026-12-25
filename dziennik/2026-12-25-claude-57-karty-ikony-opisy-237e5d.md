# [57k] Karty: ikony Shield Trigger i Blocker, opisy jak w Duel Masters
Harness: engine-v3/test/card-text.test.mjs
Nauka: opis karty ma dwie warstwy: silnik czyta skrócony tekst (src/cards/abilities.mjs), gracz widzi zdania z public/card-text.mjs. Brzmienie poprawia się tylko w tej drugiej.
Zrobione: ikony SVG zamiast ■ dla Shield Trigger i Blocker (ozdobne, nazwa stoi obok tekstem), pełne nazwy słów kluczowych, całe zdania, kolejność wierszy. Sprawdzone: npm test, zrzuty na dbo-verify-2 (duża karta i podgląd na stole), przy 300 px żaden opis nie jest ucięty; przy 220 px część długich się nie mieści (pełny opis pod kartą). Zostało: zdania efektów (tabela lokalnie w docs/karty) czekają na decyzję właściciela.
