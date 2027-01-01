-- [L45] Limit wysyłki poczty liczy listy nadawcy z ostatniej minuty przy każdej wysyłce, w transakcji z blokadą konta; bez indeksu czytał całą pocztę.
CREATE INDEX character_mail_sender_idx ON character_mail(sender_id,created_at) WHERE sender_id IS NOT NULL;
