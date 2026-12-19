-- Persist /pos state in Supabase Postgres (JSONB) with RLS enabled.
-- All reads/writes go through the Rust backend (/api/pos/state).

CREATE TABLE pos_state (
    id         TEXT PRIMARY KEY,
    state      JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE pos_state ENABLE ROW LEVEL SECURITY;
