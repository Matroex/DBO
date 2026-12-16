-- Znajomi za zgodą: jeden wiersz na parę postaci, przyjęty po ustawieniu accepted_at.
CREATE TABLE character_friends (
 requester_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 addressee_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 accepted_at timestamptz,
 PRIMARY KEY (requester_id,addressee_id),
 CHECK (requester_id<>addressee_id)
);
CREATE UNIQUE INDEX character_friends_pair ON character_friends(LEAST(requester_id,addressee_id),GREATEST(requester_id,addressee_id));
CREATE INDEX character_friends_addressee ON character_friends(addressee_id);
