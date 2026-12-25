# [44] Grafiki technik, portrety przemian, SSJ God i Perfect SSB
Harness: engine-v3/test/asset-webp-copies.test.mjs, engine-v3/test/race-sprites.test.mjs
Nauka: grafika poziomu to zawsze `assets/techniques/<id>_<poziom>.png` (przemiana: `id` = `formId`; forma finalna ma tylko `_1`, bo nie ma poziomów). Nazwy `form-<id>_N` z folderu ChatGPT trzeba przy dodawaniu przemianować. Test pada, gdy technice brakuje pliku któregoś poziomu.
Dodane: 145 ikon [44a], 71 portretów [44b] (42 pozostałe były już w repo, identyczne piksele), sprite'y SSJ God i Perfect SSB z aurami [44c] (10 sprite'ów Nameczan i Majin też było). Stare `form-*.png/jpg` nietknięte. Panel „Przemiany” i pasek premii pokazują portret z poziomu gracza.
Po CI: obiekt z `transformationFrom` wchodzi do snapshotu postaci (test parytetu), więc dane tylko do wyświetlenia czytaj poza nim.
