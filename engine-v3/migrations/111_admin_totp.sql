-- Drugi składnik logowania, włączany na serwerze poleceniem tools/admin-totp.mjs.
-- totp_last_step blokuje ponowne użycie tego samego kodu.
ALTER TABLE accounts ADD COLUMN totp_secret text CHECK (totp_secret ~ '^[A-Z2-7]{32}$');
ALTER TABLE accounts ADD COLUMN totp_last_step bigint;
