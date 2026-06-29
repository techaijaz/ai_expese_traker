-- Composite index covering the most frequent filter pattern
ALTER TABLE `transactions`
  ADD INDEX `idx_tx_user_date`      (`userId`, `date`, `isDeleted`),
  ADD INDEX `idx_tx_user_type`      (`userId`, `type`, `isDeleted`),
  ADD INDEX `idx_tx_user_deleted`   (`userId`, `isDeleted`);

-- Covering index for the trend / report queries (no JOIN needed for base filter)
ALTER TABLE `transactions`
  ADD INDEX `idx_tx_report`         (`userId`, `date`, `type`, `amount`, `isDeleted`);

-- Notifications and recurring queries
ALTER TABLE `recurring_transactions`
  ADD INDEX `idx_rec_user_nextdate` (`userId`, `nextDueDate`);
