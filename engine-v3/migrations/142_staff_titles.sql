-- Tytuły administracji: Zeno (rola gm), Bóg Światów i Bóg Zniszczenia (nowa rola moderator: tylko czat). Nadaje je wyłącznie Twórca (rola admin).
DO $$
DECLARE c text; old_id uuid; new_id uuid;
BEGIN
 SELECT conname INTO c FROM pg_constraint WHERE conrelid='account_roles'::regclass AND contype='c' AND pg_get_constraintdef(oid) LIKE '%role%';
 IF c IS NOT NULL THEN EXECUTE format('ALTER TABLE account_roles DROP CONSTRAINT %I',c); END IF;
 ALTER TABLE account_roles ADD CONSTRAINT account_roles_role_check CHECK(role IN ('player','gm','admin','moderator'));
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'item','title-zeno',jsonb_build_object('name','Zeno','slot','tytul','stackable',false,'qualityIds',jsonb_build_array('common'),'base','{}'::jsonb,'titleColor','#8fd3ff','description','Tytuł administratora gry.')),
 (new_id,'item','title-bog-swiatow',jsonb_build_object('name','Bóg Światów','slot','tytul','stackable',false,'qualityIds',jsonb_build_array('common'),'base','{}'::jsonb,'titleColor','#ffb6d9','description','Tytuł moderatora czatu.')),
 (new_id,'item','title-bog-zniszczenia',jsonb_build_object('name','Bóg Zniszczenia','slot','tytul','stackable',false,'qualityIds',jsonb_build_array('common'),'base','{}'::jsonb,'titleColor','#8a4bd8','description','Tytuł moderatora czatu.'))
 ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
