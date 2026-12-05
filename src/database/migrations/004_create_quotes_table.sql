
-- Migration 004: Create quotes table

CREATE TABLE quotes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES users(id),

    mode TEXT NOT NULL
        CHECK (mode = 'SEND'),

    source_currency VARCHAR(3) NOT NULL
        REFERENCES currencies(code),

    target_currency VARCHAR(3) NOT NULL
        REFERENCES currencies(code),

    source_amount NUMERIC(18,2) NOT NULL
        CHECK (source_amount > 0),

    fee_percentage NUMERIC NOT NULL
        CHECK (fee_percentage >= 0 AND fee_percentage < 100),

    fee_amount NUMERIC(18,2) NOT NULL
        CHECK (fee_amount >= 0),

    amount_to_convert NUMERIC(18,2) NOT NULL
        CHECK (amount_to_convert > 0),

    exchange_rate NUMERIC NOT NULL
        CHECK (exchange_rate > 0),

    target_amount NUMERIC(18,2) NOT NULL
        CHECK (target_amount > 0),

    provider TEXT NOT NULL
        CHECK (provider IN ('frankfurter', 'exchange-rate-api')),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    expires_at TIMESTAMPTZ NOT NULL,

    used_at TIMESTAMPTZ DEFAULT NULL,

    CONSTRAINT quotes_different_currencies
        CHECK (source_currency <> target_currency),

    CONSTRAINT quotes_amount_breakdown
        CHECK (source_amount = fee_amount + amount_to_convert),

    CONSTRAINT quotes_valid_expiration
        CHECK (expires_at > created_at)
);

CREATE INDEX idx_quotes_user_id
    ON quotes(user_id);

CREATE INDEX idx_quotes_expires_at
    ON quotes(expires_at);