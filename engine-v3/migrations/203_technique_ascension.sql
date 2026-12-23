-- [b] Wyniesienie techniki na Boską: najwyżej jedno na postać (klucz) i edytowalny % za punkt Boskiej KI.
CREATE TABLE character_ascensions (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 technique_id text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('divine')),
 created_at timestamptz NOT NULL DEFAULT now()
);

DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 VALUES (new_id,'combat_rules','ascension','{"divinePctPerPoint":0.00001}');

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
