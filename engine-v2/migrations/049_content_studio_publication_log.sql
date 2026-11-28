CREATE TABLE content_studio_publication_log (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 previous_revision_id uuid NOT NULL REFERENCES content_revisions(id),
 revision_id uuid NOT NULL REFERENCES content_revisions(id),
 actor_account_id uuid NOT NULL REFERENCES accounts(id),
 action text NOT NULL CHECK(action IN ('publish','restore')),
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(previous_revision_id<>revision_id)
);
