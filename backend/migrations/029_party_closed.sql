-- When a person was closed (NPA / Closed) and why. Empty on every old row, so nothing changes for them.
ALTER TABLE `parties`
  ADD COLUMN IF NOT EXISTS `closedAt` DATE NULL DEFAULT NULL AFTER `isNpa`,
  ADD COLUMN IF NOT EXISTS `closedReason` VARCHAR(200) NULL DEFAULT NULL AFTER `closedAt`;
