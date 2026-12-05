
-- Migration 007: Enforce transaction-wallet integrity
-- Garantiza que cada movimiento contable
-- pertenezca a la misma billetera de su transacción.

-- Agregamos una restricción única compuesta.
ALTER TABLE transactions
ADD CONSTRAINT transactions_id_wallet_unique
UNIQUE (id, wallet_id);

-- Garantizamos que el movimiento contable
-- utilice la billetera de su transacción.
ALTER TABLE ledger_entries
ADD CONSTRAINT ledger_entries_transaction_wallet_fk
FOREIGN KEY (transaction_id, wallet_id)
REFERENCES transactions (id, wallet_id);