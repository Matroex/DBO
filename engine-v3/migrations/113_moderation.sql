-- Moderacja: blokada konta i wyciszenie na czacie.
ALTER TABLE accounts ADD COLUMN banned_at timestamptz;
ALTER TABLE accounts ADD COLUMN ban_reason text CHECK (char_length(ban_reason) BETWEEN 1 AND 200);
ALTER TABLE accounts ADD COLUMN muted_until timestamptz;
