# [T-003] Sprite GM i przemiana Devil form

Harness: GLOSSARY.md

Nauka: Devil form to sam wygląd. Stan siedzi w `character_titles.devil_form`, więc odebranie tytułu usuwa go samo; nie dopisuj go do `character_transformation_state` (tam jest jedna przemiana rasy, liczona w statystykach). Sprite GM wymaga tytułu Zeno albo Twórcy i roli `gm`/`admin`, bo tytuł można odblokować z samego przedmiotu.

Zrobione: migracja 226, grafiki `assets/forms/body-{gm,devil,devilintro}.png` i portret `assets/techniques/devil-form_1.png`, rysowanie tylko na mapie (awatar, pulpit, Wieża i walki bez zmian), przełącznik w panelu „Przemiany” i pod mapą, `devilForm` w `/techniques` i `world-presence`. Obecni Twórcy i Zeno mają sprite od razu po aktualizacji.

Sprawdzone: `npm test`, testy bazy (tytuły, obecność, przemiany, tytuł Twórcy), usunięcie warunku roli, filtra tytułów albo CHECK z migracji wywraca test; w grze chód w 4 kierunkach, przemiana, chód w Devil form, stan po odświeżeniu i widok drugiego gracza. Po review: „Forma podstawowa” gasi też Devil form, własny ekran sam reaguje na nadanie i odebranie tytułu (sprawdzone w grze na postaci Zeno), reduced-motion zatrzymuje postój. Nie oglądane w grze: Devil form razem z włączoną przemianą rasy (to drugie: tylko stan w teście bazy).
