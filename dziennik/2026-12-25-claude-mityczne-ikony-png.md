# [ikony] Mityczny ekwipunek PvP: ikony z przezroczystym tłem

Harness: engine-v3/test/art-source.test.mjs
Nauka: grafika podmieniona pod tą samą nazwą potrzebuje nowego `?v=` w `artSource` (przeglądarka trzyma starą do 7 dni), a selektory po `src` muszą wtedy używać `*=`, nie `$=`. Nowa jakość ramki potrzebuje obu grafik (`--rim`, `--tall-rim`) i obu wpisów na liście serwera.

Zrobione: 61 ikon `assets/items/pvp-myth-*.png` z kopiami `.png.webp`; `?v=2` w grze i w podglądzie kreatora; kowal (`smith.mjs`) używa `artSource` zamiast własnej kopii; wysoka ramka mitycznej zbroi w plecaku; okno wyboru na targu nie ściska już kratek (margines przycisków z `play.css`).

Sprawdzone w przeglądarce na osobnej bazie: plecak, założony ekwipunek, dymek, targ, kreator i wszystkie 61 ikon. Zrzuty w `evidence/2026-12-25-mityczne-ikony/`.

Zostało: lista grafik w kreatorze pokazuje też pliki `.png.webp` jako osobne pozycje (tak samo dla innych ikon).
