CREATE TABLE character_mail (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 recipient_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 sender_id uuid REFERENCES characters(id) ON DELETE SET NULL,
 sender_label text NOT NULL CHECK (char_length(sender_label) BETWEEN 1 AND 64),
 subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 200),
 body text NOT NULL CHECK (char_length(body)<=10000),
 created_at timestamptz NOT NULL DEFAULT now(),
 read_at timestamptz,
 claimed_at timestamptz,
 attachment jsonb CHECK (attachment IS NULL OR jsonb_typeof(attachment)='object'),
 CHECK (claimed_at IS NULL OR attachment IS NOT NULL)
);
CREATE INDEX character_mail_inbox_idx ON character_mail(recipient_id,created_at DESC,id DESC);
