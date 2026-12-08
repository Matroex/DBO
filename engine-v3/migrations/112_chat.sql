-- Czat graczy: trzy kanały dla wszystkich i jeden na gildię.
CREATE TABLE chat_messages (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 channel text NOT NULL CHECK (channel IN ('general','trade','help','guild')),
 guild_id uuid REFERENCES guilds(id) ON DELETE CASCADE,
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 sender_name text NOT NULL CHECK (char_length(sender_name) BETWEEN 1 AND 64),
 body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 200),
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((channel='guild')=(guild_id IS NOT NULL))
);
CREATE INDEX chat_messages_channel_idx ON chat_messages(channel,id DESC) WHERE guild_id IS NULL;
CREATE INDEX chat_messages_guild_idx ON chat_messages(guild_id,id DESC) WHERE guild_id IS NOT NULL;
