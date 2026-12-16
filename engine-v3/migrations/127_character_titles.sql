-- Tytuł odblokowany z przedmiotu zostaje na stałe; najwyżej jeden jest aktywny.
CREATE TABLE character_titles (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 title_id text NOT NULL,
 active boolean NOT NULL DEFAULT false,
 unlocked_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (character_id,title_id)
);
CREATE UNIQUE INDEX character_titles_active ON character_titles(character_id) WHERE active;
