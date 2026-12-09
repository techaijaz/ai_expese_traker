-- Add smsParseMode only if missing (schema.sql baseline already includes it).
SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE settings ADD COLUMN smsParseMode ENUM(''regex'', ''ai'') NOT NULL DEFAULT ''regex''',
  'SELECT 1')
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'settings' AND COLUMN_NAME = 'smsParseMode');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
