-- [T-007] Sety 100/250/500 Nameczan, Majinów i Demonów Mrozu (81 przedmiotów). Statystyki, wzrost, poziom i jakości
-- kopiowane z bieżących przedmiotów Ziemian (także zmienionych w kreatorze), w opublikowanej rewizji i w otwartych szkicach.
-- Cele przemiany i receptury są w kodzie (upgrade-rules-v1); ustawienia z kreatora mają pierwszeństwo i zostają bez zmian.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT d.revision_id,'item',v.id,(d.data-'requiredRaces'-'retired'-'description')
   ||jsonb_build_object('name',v.name,'requiredRace',v.race,'image','assets/items/'||v.id||'.png')
 FROM (VALUES
  ('nameczanin-100-bron','nameczanin','earth-100-bron','Bicz Adepta Namek'),
  ('nameczanin-100-opaska','nameczanin','earth-100-opaska','Opaska Adepta Namek'),
  ('nameczanin-100-kolczyki','nameczanin','earth-100-kolczyki','Kolczyki Adepta Namek'),
  ('nameczanin-100-naszyjnik','nameczanin','earth-100-naszyjnik','Naszyjnik Adepta Namek'),
  ('nameczanin-100-zbroja','nameczanin','earth-100-zbroja','Zbroja Adepta Namek'),
  ('nameczanin-100-rekawice','nameczanin','earth-100-rekawice','Rękawice Adepta Namek'),
  ('nameczanin-100-pas','nameczanin','earth-100-pas','Pas Adepta Namek'),
  ('nameczanin-100-pierscien','nameczanin','earth-100-pierscien','Pierścień Adepta Namek'),
  ('nameczanin-100-buty','nameczanin','earth-100-buty','Buty Adepta Namek'),
  ('nameczanin-250-bron','nameczanin','earth-250-bron','Bicz Wojownika Namek'),
  ('nameczanin-250-opaska','nameczanin','earth-250-opaska','Opaska Wojownika Namek'),
  ('nameczanin-250-kolczyki','nameczanin','earth-250-kolczyki','Kolczyki Wojownika Namek'),
  ('nameczanin-250-naszyjnik','nameczanin','earth-250-naszyjnik','Naszyjnik Wojownika Namek'),
  ('nameczanin-250-zbroja','nameczanin','earth-250-zbroja','Zbroja Wojownika Namek'),
  ('nameczanin-250-rekawice','nameczanin','earth-250-rekawice','Rękawice Wojownika Namek'),
  ('nameczanin-250-pas','nameczanin','earth-250-pas','Pas Wojownika Namek'),
  ('nameczanin-250-pierscien','nameczanin','earth-250-pierscien','Pierścień Wojownika Namek'),
  ('nameczanin-250-buty','nameczanin','earth-250-buty','Buty Wojownika Namek'),
  ('nameczanin-500-bron','nameczanin','earth-500-bron','Bicz Wielkiego Starszego'),
  ('nameczanin-500-opaska','nameczanin','earth-500-opaska','Opaska Wielkiego Starszego'),
  ('nameczanin-500-kolczyki','nameczanin','earth-500-kolczyki','Kolczyki Wielkiego Starszego'),
  ('nameczanin-500-naszyjnik','nameczanin','earth-500-naszyjnik','Naszyjnik Wielkiego Starszego'),
  ('nameczanin-500-zbroja','nameczanin','earth-500-zbroja','Zbroja Wielkiego Starszego'),
  ('nameczanin-500-rekawice','nameczanin','earth-500-rekawice','Rękawice Wielkiego Starszego'),
  ('nameczanin-500-pas','nameczanin','earth-500-pas','Pas Wielkiego Starszego'),
  ('nameczanin-500-pierscien','nameczanin','earth-500-pierscien','Pierścień Wielkiego Starszego'),
  ('nameczanin-500-buty','nameczanin','earth-500-buty','Buty Wielkiego Starszego'),
  ('majin-100-bron','majin','earth-100-bron','Ostrze Młodego Majina'),
  ('majin-100-opaska','majin','earth-100-opaska','Opaska Młodego Majina'),
  ('majin-100-kolczyki','majin','earth-100-kolczyki','Kolczyki Młodego Majina'),
  ('majin-100-naszyjnik','majin','earth-100-naszyjnik','Naszyjnik Młodego Majina'),
  ('majin-100-zbroja','majin','earth-100-zbroja','Zbroja Młodego Majina'),
  ('majin-100-rekawice','majin','earth-100-rekawice','Rękawice Młodego Majina'),
  ('majin-100-pas','majin','earth-100-pas','Pas Młodego Majina'),
  ('majin-100-pierscien','majin','earth-100-pierscien','Pierścień Młodego Majina'),
  ('majin-100-buty','majin','earth-100-buty','Buty Młodego Majina'),
  ('majin-250-bron','majin','earth-250-bron','Ostrze Chaosu'),
  ('majin-250-opaska','majin','earth-250-opaska','Opaska Chaosu'),
  ('majin-250-kolczyki','majin','earth-250-kolczyki','Kolczyki Chaosu'),
  ('majin-250-naszyjnik','majin','earth-250-naszyjnik','Naszyjnik Chaosu'),
  ('majin-250-zbroja','majin','earth-250-zbroja','Zbroja Chaosu'),
  ('majin-250-rekawice','majin','earth-250-rekawice','Rękawice Chaosu'),
  ('majin-250-pas','majin','earth-250-pas','Pas Chaosu'),
  ('majin-250-pierscien','majin','earth-250-pierscien','Pierścień Chaosu'),
  ('majin-250-buty','majin','earth-250-buty','Buty Chaosu'),
  ('majin-500-bron','majin','earth-500-bron','Ostrze Pradawnego Majina'),
  ('majin-500-opaska','majin','earth-500-opaska','Opaska Pradawnego Majina'),
  ('majin-500-kolczyki','majin','earth-500-kolczyki','Kolczyki Pradawnego Majina'),
  ('majin-500-naszyjnik','majin','earth-500-naszyjnik','Naszyjnik Pradawnego Majina'),
  ('majin-500-zbroja','majin','earth-500-zbroja','Zbroja Pradawnego Majina'),
  ('majin-500-rekawice','majin','earth-500-rekawice','Rękawice Pradawnego Majina'),
  ('majin-500-pas','majin','earth-500-pas','Pas Pradawnego Majina'),
  ('majin-500-pierscien','majin','earth-500-pierscien','Pierścień Pradawnego Majina'),
  ('majin-500-buty','majin','earth-500-buty','Buty Pradawnego Majina'),
  ('demon-mrozu-100-bron','demon-mrozu','earth-100-bron','Ostrze Żołnierza Mrozu'),
  ('demon-mrozu-100-opaska','demon-mrozu','earth-100-opaska','Opaska Żołnierza Mrozu'),
  ('demon-mrozu-100-kolczyki','demon-mrozu','earth-100-kolczyki','Kolczyki Żołnierza Mrozu'),
  ('demon-mrozu-100-naszyjnik','demon-mrozu','earth-100-naszyjnik','Naszyjnik Żołnierza Mrozu'),
  ('demon-mrozu-100-zbroja','demon-mrozu','earth-100-zbroja','Zbroja Żołnierza Mrozu'),
  ('demon-mrozu-100-rekawice','demon-mrozu','earth-100-rekawice','Rękawice Żołnierza Mrozu'),
  ('demon-mrozu-100-pas','demon-mrozu','earth-100-pas','Pas Żołnierza Mrozu'),
  ('demon-mrozu-100-pierscien','demon-mrozu','earth-100-pierscien','Pierścień Żołnierza Mrozu'),
  ('demon-mrozu-100-buty','demon-mrozu','earth-100-buty','Buty Żołnierza Mrozu'),
  ('demon-mrozu-250-bron','demon-mrozu','earth-250-bron','Ostrze Elity Mrozu'),
  ('demon-mrozu-250-opaska','demon-mrozu','earth-250-opaska','Opaska Elity Mrozu'),
  ('demon-mrozu-250-kolczyki','demon-mrozu','earth-250-kolczyki','Kolczyki Elity Mrozu'),
  ('demon-mrozu-250-naszyjnik','demon-mrozu','earth-250-naszyjnik','Naszyjnik Elity Mrozu'),
  ('demon-mrozu-250-zbroja','demon-mrozu','earth-250-zbroja','Zbroja Elity Mrozu'),
  ('demon-mrozu-250-rekawice','demon-mrozu','earth-250-rekawice','Rękawice Elity Mrozu'),
  ('demon-mrozu-250-pas','demon-mrozu','earth-250-pas','Pas Elity Mrozu'),
  ('demon-mrozu-250-pierscien','demon-mrozu','earth-250-pierscien','Pierścień Elity Mrozu'),
  ('demon-mrozu-250-buty','demon-mrozu','earth-250-buty','Buty Elity Mrozu'),
  ('demon-mrozu-500-bron','demon-mrozu','earth-500-bron','Ostrze Imperatora Mrozu'),
  ('demon-mrozu-500-opaska','demon-mrozu','earth-500-opaska','Opaska Imperatora Mrozu'),
  ('demon-mrozu-500-kolczyki','demon-mrozu','earth-500-kolczyki','Kolczyki Imperatora Mrozu'),
  ('demon-mrozu-500-naszyjnik','demon-mrozu','earth-500-naszyjnik','Naszyjnik Imperatora Mrozu'),
  ('demon-mrozu-500-zbroja','demon-mrozu','earth-500-zbroja','Zbroja Imperatora Mrozu'),
  ('demon-mrozu-500-rekawice','demon-mrozu','earth-500-rekawice','Rękawice Imperatora Mrozu'),
  ('demon-mrozu-500-pas','demon-mrozu','earth-500-pas','Pas Imperatora Mrozu'),
  ('demon-mrozu-500-pierscien','demon-mrozu','earth-500-pierscien','Pierścień Imperatora Mrozu'),
  ('demon-mrozu-500-buty','demon-mrozu','earth-500-buty','Buty Imperatora Mrozu')
 ) AS v(id,race,source,name)
 JOIN content_definitions d ON d.kind='item' AND d.definition_id=v.source
 JOIN content_revisions r ON r.id=d.revision_id AND (r.id=new_id OR r.status='draft')
 ON CONFLICT DO NOTHING;
 IF (SELECT count(*) FROM content_definitions WHERE revision_id=new_id AND kind='item'
     AND definition_id ~ '^(nameczanin|majin|demon-mrozu)-(100|250|500)-')<>81
  THEN RAISE EXCEPTION 'expected 81 set pieces'; END IF;

 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
