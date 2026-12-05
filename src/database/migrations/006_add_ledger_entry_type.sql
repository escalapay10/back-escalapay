
-- Migration 006: Add ledger entry type

-- Deriva el tipo contable del signo del movimiento.
-- Los importes positivos representan CREDIT.
-- Los importes negativos representan DEBIT.

ALTER TABLE ledger_entries
ADD COLUMN entry_type TEXT
GENERATED ALWAYS AS (
    CASE
        WHEN amount_delta > 0 THEN 'CREDIT'
        ELSE 'DEBIT'
    END
) STORED;

-- Documentamos los valores permitidos.
ALTER TABLE ledger_entries
ADD CONSTRAINT ledger_entry_type_valid
CHECK (entry_type IN ('CREDIT', 'DEBIT'));