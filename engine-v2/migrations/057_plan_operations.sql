CREATE TABLE inventory_plan_operations (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 operation_id uuid NOT NULL,
 source_item_id uuid NOT NULL,
 target_item_id uuid NOT NULL,
 revision_id uuid NOT NULL REFERENCES content_revisions(id),
 result jsonb NOT NULL CHECK(jsonb_typeof(result)='object'),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(character_id,operation_id),
 CHECK(source_item_id<>target_item_id)
);
