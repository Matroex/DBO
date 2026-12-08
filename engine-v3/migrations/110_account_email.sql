-- E-mail trafia na konto dopiero po potwierdzeniu linkiem, więc zapisany adres jest zawsze zweryfikowany.
ALTER TABLE accounts ADD COLUMN email text CHECK (length(email) BETWEEN 3 AND 254);
CREATE UNIQUE INDEX accounts_email_unique ON accounts (lower(email));
-- Jednorazowe linki: w bazie leży tylko skrót tokenu.
CREATE TABLE account_tokens (
 token_hash text PRIMARY KEY,
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 purpose text NOT NULL CHECK (purpose IN ('verify_email','reset_password')),
 email text NOT NULL,
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX account_tokens_account_idx ON account_tokens(account_id,purpose);
