DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
  (new_id,'technique','dzialo_ki','{"id":"dzialo_ki","name":"Działo KI","description":"Skup energię KI w koniuszku palca, a następnie wystrzel wiązkę laserową KI w jeden cel. Każdy kolejny laser w tej samej turze ma o 10% mniej mocy.","cost":100,"baseDamage":100,"cooldownMs":15000,"cooldownRounds":15,"upgrades":[{"to":2,"level":150,"kiStat":200,"gold":5000,"particles":{"zenkai":500}},{"to":3,"level":500,"kiStat":1000,"gold":50000,"particles":{"zenkai":1500}},{"to":4,"level":800,"kiStat":5000,"gold":500000,"particles":{"zenkai":5000}},{"to":5,"level":1000,"kiStat":10000,"gold":5000000,"particles":{"zenkai":10000}}]}'::jsonb)
  ON CONFLICT DO NOTHING;

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
