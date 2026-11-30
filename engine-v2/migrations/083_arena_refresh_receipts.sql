CREATE TABLE arena_refresh_receipts (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 operation_id uuid NOT NULL,
 day date NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(character_id,operation_id),
 FOREIGN KEY(character_id,day) REFERENCES arena_selections(character_id,day) ON DELETE CASCADE
);
