ALTER TABLE `transactions`
  DROP INDEX `idx_tx_user_date`,
  DROP INDEX `idx_tx_user_type`,
  DROP INDEX `idx_tx_user_deleted`,
  DROP INDEX `idx_tx_report`;

ALTER TABLE `recurring_transactions`
  DROP INDEX `idx_rec_user_nextdate`;
