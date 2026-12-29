-- [T-002] Zakup Zeni przez Stripe. Zamówienia i zwroty zostają także po usunięciu konta (dokumentacja sprzedaży).
CREATE TABLE payment_orders (
 id uuid PRIMARY KEY,
 account_id uuid NOT NULL REFERENCES accounts(id),
 character_id uuid NOT NULL REFERENCES characters(id),
 pack_id text NOT NULL,
 zeni integer NOT NULL CHECK(zeni>0),
 amount integer NOT NULL CHECK(amount>0),
 currency text NOT NULL DEFAULT 'pln',
 status text NOT NULL DEFAULT 'created' CHECK(status IN ('created','pending','paid','failed','expired','mismatch')),
 stripe_session_id text UNIQUE,
 stripe_payment_intent text,
 terms_version text NOT NULL,
 consent_at timestamptz NOT NULL DEFAULT now(),
 created_at timestamptz NOT NULL DEFAULT now(),
 paid_at timestamptz
);
CREATE INDEX payment_orders_account ON payment_orders(account_id,created_at DESC);
CREATE INDEX payment_orders_created ON payment_orders(created_at DESC);
-- Zwroty i spory po identyfikatorze płatności: zdarzenia Stripe nie mają gwarantowanej kolejności,
-- więc mogą przyjść przed potwierdzeniem zamówienia.
CREATE TABLE payment_reversals (
 stripe_id text PRIMARY KEY,
 kind text NOT NULL CHECK(kind IN ('refund','dispute')),
 payment_intent text,
 amount integer NOT NULL,
 status text NOT NULL,
 event_created bigint NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payment_reversals_intent ON payment_reversals(payment_intent);

DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 -- Przykładowe pakiety za 10, 25 i 50 zł: do zmiany w Panelu Twórcy przed włączeniem sprzedaży.
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES(new_id,'combat_rules','zeni_packs',
  '{"enabled":false,"packs":[{"id":"zeni-maly","zeni":75,"price":1000},{"id":"zeni-sredni","zeni":200,"price":2500},{"id":"zeni-duzy","zeni":450,"price":5000}]}');
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
