-- Independent editor history; no effect on live world until a separately authorized activation.
CREATE TABLE world_editor_revisions (
 id uuid PRIMARY KEY,
 parent_id uuid REFERENCES world_editor_revisions(id),
 actor_account_id uuid REFERENCES accounts(id),
 snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot)='object'),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE world_editor_head (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 revision_id uuid NOT NULL REFERENCES world_editor_revisions(id)
);
