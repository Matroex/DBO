-- Tytuł „Twórca” (czarny): dostają go postacie kont z uprawnieniami panelu twórcy (rola admin), zarówno obecne, jak i przyszłe.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'item','title-tworca',jsonb_build_object('name','Twórca','slot','tytul','stackable',false,'qualityIds',jsonb_build_array('common'),'base','{}'::jsonb,'titleColor','#000000','description','Tytuł osób z uprawnieniami do panelu twórcy.'))
 ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
CREATE FUNCTION grant_creator_title(target uuid) RETURNS void LANGUAGE sql AS $$
 INSERT INTO character_titles(character_id,title_id,active)
 VALUES(target,'title-tworca',NOT EXISTS(SELECT 1 FROM character_titles WHERE character_id=target AND active))
 ON CONFLICT DO NOTHING
$$;
-- Odebranie roli admin zabiera też tytuł.
CREATE FUNCTION creator_title_on_role() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.role='admin' THEN PERFORM grant_creator_title(id) FROM characters WHERE account_id=NEW.account_id; END IF;
 ELSIF OLD.role='admin' THEN
  DELETE FROM character_titles WHERE title_id='title-tworca' AND character_id IN (SELECT id FROM characters WHERE account_id=OLD.account_id);
 END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER creator_title_role AFTER INSERT OR DELETE ON account_roles FOR EACH ROW EXECUTE FUNCTION creator_title_on_role();
CREATE FUNCTION creator_title_on_character() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM account_roles WHERE account_id=NEW.account_id AND role='admin') THEN PERFORM grant_creator_title(NEW.id); END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER creator_title_character AFTER INSERT ON characters FOR EACH ROW EXECUTE FUNCTION creator_title_on_character();
SELECT grant_creator_title(c.id) FROM characters c JOIN account_roles r ON r.account_id=c.account_id AND r.role='admin';
