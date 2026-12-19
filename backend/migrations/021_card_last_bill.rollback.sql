ALTER TABLE `accounts`
  DROP COLUMN IF EXISTS `lastBillAmount`,
  DROP COLUMN IF EXISTS `lastBillDate`;
