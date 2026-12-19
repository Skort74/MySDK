-- Persist MVP manual payment confirmation on orders

ALTER TABLE orders
    ADD COLUMN payment_method TEXT CHECK (payment_method IN ('QRIS', 'Transfer Bank', 'Bayar di Tempat')),
    ADD COLUMN payment_status TEXT NOT NULL CHECK (payment_status IN ('unpaid', 'paid')) DEFAULT 'unpaid',
    ADD COLUMN paid_at        TIMESTAMPTZ;
