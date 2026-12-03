-- Persistent market escrow: an offer holds the original item instance data.
CREATE TABLE market_offers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 seller_id uuid NOT NULL REFERENCES characters(id),
 definition_id text NOT NULL,
 quality_id text NOT NULL,
 upgrade_level integer NOT NULL CHECK(upgrade_level>=0),
 quantity bigint NOT NULL CHECK(quantity BETWEEN 1 AND 4000),
 attributes jsonb NOT NULL CHECK(jsonb_typeof(attributes)='object'),
 price numeric(12,0) NOT NULL CHECK(price BETWEEN 1 AND 999999999999),
 created_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','sold','cancelled')),
 buyer_id uuid REFERENCES characters(id),
 settled_at timestamptz,
 CHECK(buyer_id IS NULL OR buyer_id<>seller_id),
 CHECK((status='open' AND buyer_id IS NULL AND settled_at IS NULL) OR
       (status='sold' AND buyer_id IS NOT NULL AND settled_at IS NOT NULL) OR
       (status='cancelled' AND buyer_id IS NULL AND settled_at IS NOT NULL))
);
CREATE INDEX market_open_idx ON market_offers(created_at DESC,id DESC) WHERE status='open';
CREATE INDEX market_seller_idx ON market_offers(seller_id,created_at DESC);
CREATE INDEX market_buyer_idx ON market_offers(buyer_id,settled_at DESC) WHERE buyer_id IS NOT NULL;
CREATE TABLE market_operations (
 character_id uuid NOT NULL REFERENCES characters(id),
 operation_id uuid NOT NULL,
 request_hash text NOT NULL,
 result jsonb NOT NULL CHECK(jsonb_typeof(result)='object'),
 PRIMARY KEY(character_id,operation_id)
);
