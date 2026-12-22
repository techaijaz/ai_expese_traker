CREATE TABLE IF NOT EXISTS `app_settings` (
  `name` varchar(64) NOT NULL,
  `value` text NOT NULL,
  `updatedAt` datetime NOT NULL,
  PRIMARY KEY (`name`)
);
