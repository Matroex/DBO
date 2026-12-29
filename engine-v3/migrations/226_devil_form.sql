-- [T-003] Devil form (sam wygląd na mapie) włączona na tytule Zeno albo Twórcy: odebranie tytułu usuwa ją razem z wierszem.
ALTER TABLE character_titles ADD COLUMN devil_form boolean NOT NULL DEFAULT false
 CHECK (NOT devil_form OR title_id IN ('title-zeno','title-tworca'));
