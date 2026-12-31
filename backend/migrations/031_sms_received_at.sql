-- When the SMS reached the phone (the phone says so). Empty for older rows and old app versions: created_at is used then.
SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE pending_sms_transactions ADD COLUMN received_at DATETIME NULL AFTER created_at',
  'SELECT 1')
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pending_sms_transactions' AND COLUMN_NAME = 'received_at');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
