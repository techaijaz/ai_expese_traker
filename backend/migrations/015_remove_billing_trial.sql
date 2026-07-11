ALTER TABLE users
  DROP COLUMN plan,
  DROP COLUMN trialStart,
  DROP COLUMN trialEnd,
  DROP COLUMN isTrialUsed;

DROP TABLE IF EXISTS manual_payments;
DROP TABLE IF EXISTS system_settings;
