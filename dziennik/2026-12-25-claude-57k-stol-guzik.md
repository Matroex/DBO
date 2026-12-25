# [57k] Karty: stół „Świątynia chmur” i guzik „Jadeitowe łuki”
Harness: engine-v3/test/card-table.test.mjs
Nauka: kolumna obok stołu nie może dostać `position`: przykrywa wtedy okrągły guzik (guzik siedzi w `.card-board` z `isolation:isolate`) i nie da się go kliknąć. Zmiany w stole sprawdza się też `elementFromPoint` na guziku.
- Grafiki spoza gita: `python engine-v3/tools/card-art.py grafiki-od-chatgpt/57k` → `assets/cards/` (8 plików, spis kart zostaje). Bez nich stół wygląda jak wcześniej (klasy `has-table`, `has-guzik` włącza dopiero wczytany obrazek).
- Decyzja właściciela: tylko stół A, bez przełącznika; B i C z LISTA.md nieużyte.
- Każdy rząd stołu dostaje swój pas z grafiki, więc linie wypadają między strefami bez zmiany rozmiaru kart.
- Sprawdzone: `npm test`; partia dwóch graczy w Edge (CDP) 1920×1080, 1400×800, 390×844, 844×390, stany guzika w 108 i 72 px, klikalność i wciśnięcie, stary wygląd bez plików. Zrzuty w `evidence/2026-12-25-57k-stol/`.
- Po review: nieaktywny guzik zawsze dostaje grafikę przygaszoną; napisy na guziku nie schodzą poniżej 10 px, długie słowa łamią się na miękkim łączniku (`hyphened` w `card-table.mjs`).
- Zostaje: akceptacja właściciela. Na telefonie w pionie guzik zachodzi na piątą kartę przeciwnika (było też przed zmianą: `padding-right` pola nadpisuje późniejsza reguła `.card-zone`).
