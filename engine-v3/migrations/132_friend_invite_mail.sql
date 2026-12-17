-- Zaproszenia do przyjaciół przychodzą do zakładki „Raporty” z przyciskami Przyjmij / Odrzuć.
ALTER TABLE character_mail ADD COLUMN action jsonb CHECK (action IS NULL OR jsonb_typeof(action)='object');
INSERT INTO character_mail(recipient_id,sender_label,subject,body,kind,action)
SELECT f.addressee_id,'Przyjaciele','Zaproszenie do przyjaciół: '||r.name,r.name||' zaprasza Cię do grona przyjaciół.','report',jsonb_build_object('type','friend_invite','fromId',f.requester_id)
FROM character_friends f JOIN characters r ON r.id=f.requester_id JOIN characters a ON a.id=f.addressee_id
WHERE f.accepted_at IS NULL AND r.deleted_at IS NULL AND a.deleted_at IS NULL;
