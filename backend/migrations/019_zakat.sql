-- Zakat: the person's own rules, and a note of what they gave.
-- Kept apart from `settings` so login does not depend on this migration.
CREATE TABLE `zakat_settings` (
  `userId` bigint(20) NOT NULL,
  `silverPrice` decimal(10,2) DEFAULT NULL COMMENT 'per gram, entered by the person',
  `goldPrice` decimal(10,2) DEFAULT NULL COMMENT 'per gram, entered by the person',
  `nisabBasis` enum('silver','gold') NOT NULL DEFAULT 'silver',
  `debtMode` enum('dues','dues_year','full') NOT NULL DEFAULT 'dues_year',
  `hijriMonth` tinyint(4) NOT NULL DEFAULT 9,
  `hijriDay` tinyint(4) NOT NULL DEFAULT 1,
  `counted` text NOT NULL COMMENT 'JSON: {"account:<id>": true, "asset:<id>": false}',
  `updatedAt` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`userId`),
  CONSTRAINT `zakat_settings_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `zakat_payments` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `publicId` char(36) NOT NULL,
  `userId` bigint(20) NOT NULL,
  `transactionId` bigint(20) NOT NULL COMMENT 'the expense that took the money out of the account',
  `forHijriYear` smallint(6) NOT NULL COMMENT 'the zakat year this payment is for, e.g. 1448',
  `paidOn` date NOT NULL,
  `amount` decimal(15,2) NOT NULL,
  `recipient` varchar(120) DEFAULT NULL,
  `note` varchar(255) DEFAULT NULL,
  `isDeleted` tinyint(1) NOT NULL DEFAULT 0,
  `createdAt` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_zakat_payment_public` (`publicId`),
  KEY `idx_zakat_payment_user` (`userId`, `paidOn`),
  CONSTRAINT `zakat_payments_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `zakat_payments_ibfk_2` FOREIGN KEY (`transactionId`) REFERENCES `transactions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
