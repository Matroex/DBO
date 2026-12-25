# [52] Grafiki i animacje ręcznej Wieży (52b–52e)
Harness: engine-v3/test/manual-tower-view.test.mjs
Nauka: strony gry chowa atrybut `hidden`, więc pętla rysowania nie może kończyć się na `closest('[hidden]')` — przy otwarciu walki po przeładowaniu arena zostaje pusta. Napis „PIĘTRO” jest już na grafice nagłówka 52d.

Ekran walki ręcznej ma widok boczny z tłami 52b, arkuszami 52e (statyczne 52c tylko do czasu ich wczytania) i panel 52d na komputer i telefon ze stanami odnowienia i braku KI. Logika walki bez zmian (widok sesji dostał tylko `form.id` do ikony). Sprawdzone w przeglądarce: 5 pięter na szerokim i wąskim ekranie. Okna wejścia do wieży nie zmieniałem. Zostało: techniki bez grafiki w `assets/techniques` pokazują zaślepkę ✦.
