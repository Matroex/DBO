-- Approval applies to an immutable publication, not to a mutable editor draft.
CREATE TABLE world_geometry_approvals (
 publication_id uuid PRIMARY KEY REFERENCES world_editor_publications(id),
 actor_account_id uuid NOT NULL REFERENCES accounts(id),
 approved_map_ids text[] NOT NULL CHECK(cardinality(approved_map_ids)>0),
 approved_at timestamptz NOT NULL DEFAULT now()
);
