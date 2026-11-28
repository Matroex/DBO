-- Publication history is independent of drafts. No gameplay reader is enabled by this migration.
CREATE TABLE world_editor_publications (
 id uuid PRIMARY KEY,
 revision_id uuid NOT NULL REFERENCES world_editor_revisions(id),
 previous_id uuid REFERENCES world_editor_publications(id),
 actor_account_id uuid NOT NULL REFERENCES accounts(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE world_editor_publication_head (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 publication_id uuid NOT NULL REFERENCES world_editor_publications(id)
);
