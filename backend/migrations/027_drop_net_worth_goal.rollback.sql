-- Puts the columns back empty: any goal or target saved before is not recovered.
ALTER TABLE `settings`
  ADD COLUMN IF NOT EXISTS `growthGoalPct` decimal(5,2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `targetAmount` decimal(15,2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `targetDate` date DEFAULT NULL;
