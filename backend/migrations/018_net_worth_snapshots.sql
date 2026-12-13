-- One saved net worth per person per month, with every part kept apart,
-- so the page can show real growth and what changed since last month.
CREATE TABLE `net_worth_snapshots` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `userId` bigint(20) NOT NULL,
  `month` date NOT NULL COMMENT 'first day of the month',
  `netWorth` decimal(15,2) NOT NULL,
  `liquidAssets` decimal(15,2) NOT NULL DEFAULT 0,
  `investments` decimal(15,2) NOT NULL DEFAULT 0,
  `physicalAssets` decimal(15,2) NOT NULL DEFAULT 0,
  `receivables` decimal(15,2) NOT NULL DEFAULT 0,
  `formalLoans` decimal(15,2) NOT NULL DEFAULT 0,
  `creditCardDebt` decimal(15,2) NOT NULL DEFAULT 0,
  `overdrawn` decimal(15,2) NOT NULL DEFAULT 0,
  `informalDebt` decimal(15,2) NOT NULL DEFAULT 0,
  `createdAt` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_net_worth_month` (`userId`, `month`),
  CONSTRAINT `net_worth_snapshots_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- The person's own goal for the net worth page. All optional.
ALTER TABLE `settings`
  ADD COLUMN `growthGoalPct` decimal(5,2) DEFAULT NULL,
  ADD COLUMN `targetAmount` decimal(15,2) DEFAULT NULL,
  ADD COLUMN `targetDate` date DEFAULT NULL;
