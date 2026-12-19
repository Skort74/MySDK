-- mySDK MVP schema for Supabase (PostgreSQL)
-- Run via Supabase SQL Editor or `sqlx migrate run`

CREATE TABLE users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('customer', 'penjual', 'admin')) DEFAULT 'customer',
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE warungs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id    UUID NOT NULL UNIQUE REFERENCES users(id),
    name        TEXT NOT NULL,
    description TEXT,
    is_open     BOOLEAN NOT NULL DEFAULT TRUE,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE menus (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    warung_id    UUID NOT NULL REFERENCES warungs(id),
    name         TEXT NOT NULL,
    description  TEXT,
    price        INTEGER NOT NULL CHECK (price > 0),
    photo_url    TEXT,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_menus_warung_id ON menus(warung_id);

CREATE TABLE orders (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_code  TEXT NOT NULL UNIQUE,
    customer_id UUID NOT NULL REFERENCES users(id),
    warung_id   UUID NOT NULL REFERENCES warungs(id),
    status      TEXT NOT NULL CHECK (status IN ('pending', 'diproses', 'selesai', 'batal')) DEFAULT 'pending',
    total_price INTEGER NOT NULL CHECK (total_price >= 0),
    note        TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_customer_id ON orders(customer_id);
CREATE INDEX idx_orders_warung_id_status ON orders(warung_id, status);
CREATE INDEX idx_orders_created_at ON orders(created_at DESC);

CREATE TABLE order_items (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id       UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    menu_id        UUID NOT NULL REFERENCES menus(id),
    menu_name_snap TEXT NOT NULL,
    price_snapshot INTEGER NOT NULL CHECK (price_snapshot > 0),
    qty            INTEGER NOT NULL CHECK (qty > 0)
);

CREATE INDEX idx_order_items_order_id ON order_items(order_id);

-- Lock down direct PostgREST/anon access; all traffic goes through the Rust backend.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE warungs ENABLE ROW LEVEL SECURITY;
ALTER TABLE menus ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
