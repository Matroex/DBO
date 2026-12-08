-- Kiedy i którą wersję regulaminu zaakceptowano przy rejestracji. Starsze konta mają puste pola.
ALTER TABLE accounts ADD COLUMN terms_version text CHECK (char_length(terms_version) BETWEEN 1 AND 32);
ALTER TABLE accounts ADD COLUMN terms_accepted_at timestamptz;
