
-- Migration 005: Create transactions and ledger entries

CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    wallet_id UUID NOT NULL
        REFERENCES wallets(id),

    type TEXT NOT NULL
        CHECK (type IN ('DEPOSIT', 'BUY', 'WITHDRAWAL')),

    status TEXT NOT NULL DEFAULT 'COMPLETED'
        CHECK (status IN ('COMPLETED')),

    source_currency VARCHAR(3)
        REFERENCES currencies(code),

    target_currency VARCHAR(3)
        REFERENCES currencies(code),

    source_amount NUMERIC(18,2)
        CHECK (source_amount > 0),

    fee_amount NUMERIC(18,2) NOT NULL DEFAULT 0
        CHECK (fee_amount >= 0),

    target_amount NUMERIC(18,2)
        CHECK (target_amount > 0),

    quote_id UUID UNIQUE
        REFERENCES quotes(id),

    idempotency_key UUID,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT transactions_currencies_different
        CHECK (
            source_currency IS NULL
            OR target_currency IS NULL
            OR source_currency <> target_currency
        ),

    CONSTRAINT transactions_type_fields
        CHECK (
            (type = 'DEPOSIT'
                AND source_currency IS NULL
                AND target_currency IS NOT NULL
                AND source_amount IS NULL
                AND target_amount IS NOT NULL
                AND quote_id IS NULL)
            OR
            (type = 'WITHDRAWAL'
                AND source_currency IS NOT NULL
                AND target_currency IS NULL
                AND source_amount IS NOT NULL
                AND target_amount IS NULL
                AND quote_id IS NULL)
            OR
            (type = 'BUY'
                AND source_currency IS NOT NULL
                AND target_currency IS NOT NULL
                AND source_amount IS NOT NULL
                AND target_amount IS NOT NULL
                AND quote_id IS NOT NULL)
        )
);

CREATE UNIQUE INDEX idx_transactions_idempotency
    ON transactions(wallet_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL;

CREATE INDEX idx_transactions_wallet_created
    ON transactions(wallet_id, created_at DESC);


CREATE TABLE ledger_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    transaction_id UUID NOT NULL
        REFERENCES transactions(id),

    wallet_id UUID NOT NULL
        REFERENCES wallets(id),

    currency_code VARCHAR(3) NOT NULL
        REFERENCES currencies(code),

    amount_delta NUMERIC(18,2) NOT NULL
        CHECK (amount_delta <> 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ledger_transaction_currency_unique
        UNIQUE (transaction_id, currency_code)
);

CREATE INDEX idx_ledger_wallet_created
    ON ledger_entries(wallet_id, created_at DESC);