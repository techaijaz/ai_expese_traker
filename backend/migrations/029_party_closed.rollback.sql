-- Drops the closing day and reason; a closed person stays closed (isNpa is untouched).
ALTER TABLE `parties`
  DROP COLUMN IF EXISTS `closedReason`,
  DROP COLUMN IF EXISTS `closedAt`;
