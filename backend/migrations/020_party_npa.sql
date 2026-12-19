-- A person who owes money that will not come back (NPA). The balance stays on their page and in the
-- ledger; it is only left out of net worth and zakat.
ALTER TABLE `parties` ADD COLUMN IF NOT EXISTS `isNpa` tinyint(1) NOT NULL DEFAULT 0;
