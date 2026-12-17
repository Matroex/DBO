-- Poczta: rodzaje wiadomości (zakładki), ważność 14 dni (dotychczasowe wiadomości liczą 14 dni od wdrożenia) i wspólna skrzynka Support dla GM.
ALTER TABLE character_mail
 ADD COLUMN kind text NOT NULL DEFAULT 'message' CHECK (kind IN ('message','report','system')),
 ADD COLUMN expires_at timestamptz NOT NULL DEFAULT now()+interval '14 days';
UPDATE character_mail SET kind='system' WHERE sender_id IS NULL;
CREATE INDEX character_mail_expiry_idx ON character_mail(expires_at);
CREATE INDEX character_mail_kind_idx ON character_mail(recipient_id,kind,created_at DESC,id DESC);
CREATE TABLE support_mail (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 sender_id uuid REFERENCES characters(id) ON DELETE SET NULL,
 sender_label text NOT NULL CHECK (char_length(sender_label) BETWEEN 1 AND 64),
 subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 200),
 body text NOT NULL CHECK (char_length(body)<=2000),
 created_at timestamptz NOT NULL DEFAULT now(),
 read_at timestamptz,
 expires_at timestamptz NOT NULL DEFAULT now()+interval '14 days'
);
CREATE INDEX support_mail_created_idx ON support_mail(created_at DESC,id DESC);
CREATE INDEX support_mail_expiry_idx ON support_mail(expires_at);
