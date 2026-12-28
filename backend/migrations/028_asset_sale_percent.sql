-- Gold and silver carry the share of today's pure rate the person gets back when selling (80, 75 ...).
-- Empty on every old row, which stays valued by hand, so no amount changes.
ALTER TABLE `assets`
  ADD COLUMN IF NOT EXISTS `salePercent` DECIMAL(5,2) NULL DEFAULT NULL AFTER `variety`;
