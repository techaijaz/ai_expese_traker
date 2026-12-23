-- Every purchase of gold, silver, land and so on is one row (a "lot") with its own quantity.
-- Existing assets become a lot of 1 with no purity, so they stay valued by hand and no amount changes.
ALTER TABLE `assets`
  MODIFY COLUMN `type` ENUM('GOLD','SILVER','VEHICLE','REAL_ESTATE','LAND','OTHER') NOT NULL,
  ADD COLUMN IF NOT EXISTS `quantity` DECIMAL(18,4) NOT NULL DEFAULT 1 AFTER `type`,
  ADD COLUMN IF NOT EXISTS `unit` VARCHAR(16) NULL DEFAULT NULL AFTER `quantity`,
  ADD COLUMN IF NOT EXISTS `variety` VARCHAR(16) NULL DEFAULT NULL AFTER `unit`;

-- Today's price per gram, typed in by the person, once for each purity
CREATE TABLE IF NOT EXISTS `asset_rates` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `userId` bigint(20) NOT NULL,
  `type` ENUM('GOLD','SILVER') NOT NULL,
  `variety` VARCHAR(16) NOT NULL,
  `ratePerUnit` DECIMAL(15,2) NOT NULL,
  `updatedAt` datetime NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `user_type_variety` (`userId`, `type`, `variety`),
  CONSTRAINT `asset_rates_user` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE
);
