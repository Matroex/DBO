-- Restore legacy quest and loot item identities. No changes to quest rewards or drop chances.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published';
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES
 (new_id,'item','reinforcement-plans','{"name":"Plany wzmocnień","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/plany-wzmocnien.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','change-scroll','{"name":"Zwój Zmiany","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/zwoj-zmiany.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','addition-chip','{"name":"Czip dodania","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/czip-dodania.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','updating-chip','{"name":"Czip aktualizujący","slot":"materiał","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/czip-aktualizujacy.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','pierscien-ojca','{"name":"Pierścień Ojca","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/pierscien-ojca.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','special-cc-capsule','{"name":"Specjalna Kapsuła CC","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/specjalna-kapsula-cc.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','senzu-bean-bag','{"name":"Torebka Fasolek Senzu","slot":"uzytkowy","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/torebka-fasolek-senzu.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','quest-red-staff','{"name":"Czerwony Kij","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/quest-czerwony-kij.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','quest-starter-gift','{"name":"Upominek Startowy","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/upominek-startowy.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','quest-old-staff','{"name":"Stara Laska","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/quest-old-staff.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','quest-golden-dragon-coin','{"name":"Złota Smocza Moneta","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/quest-golden-dragon-coin.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','quest-hermit-glasses','{"name":"Okulary Starego Pustelnika","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/quest-hermit-glasses.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','quest-ki-energy','{"name":"Energia KI","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/quest-ki-energy.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','quest-sayan-battle-outfit','{"name":"Ubranie Bojowe Sayan","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/quest-sayan-battle-outfit.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','quest-babidi-mark','{"name":"Znak Babidiego","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/quest-babidi-mark.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','quest-material-chest','{"name":"Skrzynia Materiałów","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"sell":0,"sellable":false}'::jsonb),
 (new_id,'item','quest-potara-earrings','{"name":"Kolczyki Potara","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"sell":0,"sellable":false}'::jsonb),
 (new_id,'item','quest-chief-daughter','{"name":"Córka wodza","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/quest-corka-wodza.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','quest-three-star-ball','{"name":"Smocza kula","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/quest-three-star-ball.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','quest-glory-belt','{"name":"Pas Chwały","slot":"pas","stackable":false,"requiredLevel":1,"qualityIds":["common","uncommon","rare","epic","legendary"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/pas-chwaly.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','skrzynia-lesnego-wojownika','{"name":"Skrzynia Leśnego Wojownika","slot":"uzytkowy","stackable":true,"requiredLevel":1,"qualityIds":["uncommon"],"defaultQualityId":"uncommon","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/skrzynia-lesnego-wojownika.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','guardian-chest','{"name":"Skrzynia Strażnika Lasu","slot":"pozostałe","stackable":true,"requiredLevel":1,"qualityIds":["uncommon"],"defaultQualityId":"uncommon","base":{"attack":0,"defense":0,"ki":0},"image":"assets/world/frontier/guardian-chest.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','zen-bean-green','{"name":"Zielona Fasolka Zen","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/fasolka-zen-green.png","sell":0,"sellable":false}'::jsonb),
 (new_id,'item','zen-bean-purple','{"name":"Fioletowa Fasolka Zen","slot":"quest","stackable":true,"requiredLevel":1,"qualityIds":["common"],"defaultQualityId":"common","base":{"attack":0,"defense":0,"ki":0},"image":"assets/items/fasolka-zen-purple.png","sell":0,"sellable":false}'::jsonb)
 ON CONFLICT(revision_id,kind,definition_id) DO NOTHING;
 -- Keep legacy quest reward identity while retaining the canonical equipment bonuses.
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,'item','biale-kolczyki',data FROM content_definitions
 WHERE revision_id=old_id AND kind='item' AND definition_id='white-earrings'
 ON CONFLICT(revision_id,kind,definition_id) DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
