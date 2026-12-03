-- Usunięta postać traci właściciela, ale zostaje w bazie razem z historią walk, targu i gildii.
ALTER TABLE characters ALTER COLUMN account_id DROP NOT NULL;
ALTER TABLE characters ADD COLUMN deleted_account_id uuid REFERENCES accounts(id);
ALTER TABLE characters ADD COLUMN deleted_at timestamptz;
ALTER TABLE characters ADD CONSTRAINT character_owner_or_deleted CHECK((account_id IS NULL)=(deleted_at IS NOT NULL));
