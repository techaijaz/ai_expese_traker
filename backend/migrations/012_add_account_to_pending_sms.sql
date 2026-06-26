ALTER TABLE pending_sms_transactions
ADD COLUMN matched_account_id BIGINT DEFAULT NULL,
ADD FOREIGN KEY (matched_account_id) REFERENCES accounts(id) ON DELETE SET NULL;
