-- Existing imported guilds remain readable; leadership must be assigned explicitly.
ALTER TABLE guilds ADD COLUMN tag text CHECK (char_length(tag) BETWEEN 1 AND 5);
ALTER TABLE guilds ADD COLUMN leader_id uuid REFERENCES characters(id);
ALTER TABLE guilds ADD COLUMN notes text NOT NULL DEFAULT '' CHECK (char_length(notes)<=2000);
ALTER TABLE guilds ADD COLUMN message text NOT NULL DEFAULT 'Witajcie w naszej gildii!' CHECK (char_length(message)<=2000);
CREATE UNIQUE INDEX guilds_tag_unique ON guilds(lower(tag)) WHERE tag IS NOT NULL;
-- Existing legacy rows may contain duplicate names. New named/tagged guilds must be unique.
CREATE UNIQUE INDEX guilds_managed_name_unique ON guilds(lower(name)) WHERE tag IS NOT NULL;
ALTER TABLE guild_members ADD COLUMN permissions text[] NOT NULL DEFAULT '{}' CHECK (permissions <@ ARRAY['grant','notes','upgrade','group','war','recruit','manage']::text[]);
