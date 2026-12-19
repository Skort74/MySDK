-- mySDK v2 schema: table reservations (FR-05) and promos/vouchers (FR-07)

CREATE TABLE promos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    warung_id       UUID NOT NULL REFERENCES warungs(id),
    code            TEXT NOT NULL,
    discount_amount INTEGER NOT NULL CHECK (discount_amount > 0),
    min_order       INTEGER NOT NULL DEFAULT 0 CHECK (min_order >= 0),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (warung_id, code)
);

CREATE INDEX idx_promos_warung_id ON promos(warung_id);

CREATE TABLE table_reservations (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id  UUID NOT NULL REFERENCES users(id),
    warung_id    UUID NOT NULL REFERENCES warungs(id),
    table_count  INTEGER NOT NULL CHECK (table_count > 0 AND table_count <= 20),
    reserved_for TIMESTAMPTZ NOT NULL,
    status       TEXT NOT NULL CHECK (status IN ('pending', 'dikonfirmasi', 'batal')) DEFAULT 'pending',
    note         TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reservations_customer_id ON table_reservations(customer_id);
CREATE INDEX idx_reservations_warung_id ON table_reservations(warung_id, reserved_for);

ALTER TABLE orders
    ADD COLUMN promo_code TEXT,
    ADD COLUMN discount_amount INTEGER NOT NULL DEFAULT 0 CHECK (discount_amount >= 0);

ALTER TABLE promos ENABLE ROW LEVEL SECURITY;
ALTER TABLE table_reservations ENABLE ROW LEVEL SECURITY;
