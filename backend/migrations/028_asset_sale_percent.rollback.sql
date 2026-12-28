-- Drops the sale percent: a lot priced by it goes back to the worth it has now, valued by hand.
ALTER TABLE `assets`
  DROP COLUMN IF EXISTS `salePercent`;
