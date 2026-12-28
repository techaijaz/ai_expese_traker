-- The net worth goal and target (guessing where net worth will be) were removed from the app.
ALTER TABLE `settings`
  DROP COLUMN IF EXISTS `growthGoalPct`,
  DROP COLUMN IF EXISTS `targetAmount`,
  DROP COLUMN IF EXISTS `targetDate`;
