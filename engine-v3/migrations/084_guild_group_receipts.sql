CREATE TABLE guild_group_receipts (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 operation_id uuid NOT NULL,
 request_hash text NOT NULL CHECK(length(request_hash)=64),
 recipient_count integer NOT NULL CHECK(recipient_count>=0),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(character_id,operation_id)
);
