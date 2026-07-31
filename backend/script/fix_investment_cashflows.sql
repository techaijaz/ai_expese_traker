-- ============================================================================
-- Repair INVESTMENT investedAmount / currentAmount (Gullak, Zerodha, ...)
-- Same rule as backend/script/fix_investment_cashflows.js
--
-- Rule:
--   Opening Balance amount  → starting invested
--   Each later cash in/out  → invested ± amount (floor 0)
--   currentAmount           → live balance (UI "Current")
--
-- USAGE:
--   1) @userId set karo (prod pe pehle check karo)
--   2) Preview SELECT chalao
--   3) Theek lage to UPDATE chalao
-- ============================================================================

-- >>> PROD USER ID YAHAN SET KARO <<<
SET @userId = 15;

-- Optional: sirf ye names; NULL = saari INVESTMENT accounts
-- SET @onlyNames = 'Gullak,Zerodha';  -- not used below; filter in WHERE name IN (...)

-- --------------------------------------------------------------------------
-- 0) User / accounts sanity check
-- --------------------------------------------------------------------------
SELECT id, publicId, email
FROM users
WHERE id = @userId;

SELECT id, name, type, balance, investedAmount, currentAmount
FROM accounts
WHERE userId = @userId
  AND type = 'INVESTMENT'
  AND isDeleted = 0
ORDER BY name;

-- --------------------------------------------------------------------------
-- 1) PREVIEW — before vs after (no writes)
-- --------------------------------------------------------------------------
SELECT
  a.id,
  a.name,
  a.balance,
  a.investedAmount AS invested_before,
  a.currentAmount AS current_before,
  GREATEST(
    0,
    ROUND(
      COALESCE((
        SELECT t.amount
        FROM transactions t
        WHERE t.userId = a.userId
          AND t.accountId = a.id
          AND t.isDeleted = 0
          AND t.title = 'Opening Balance'
        ORDER BY t.createdAt ASC, t.id ASC
        LIMIT 1
      ), 0)
      + COALESCE((
        SELECT SUM(
          CASE
            WHEN t.type = 'income' THEN t.amount
            WHEN t.type = 'transfer' AND t.targetAccountId = a.id THEN t.amount
            WHEN t.type = 'expense' THEN -t.amount
            WHEN t.type = 'transfer' AND t.accountId = a.id THEN -t.amount
            ELSE 0
          END
        )
        FROM transactions t
        WHERE t.userId = a.userId
          AND t.isDeleted = 0
          AND (t.accountId = a.id OR t.targetAccountId = a.id)
          AND NOT (t.title = 'Opening Balance' AND t.accountId = a.id)
      ), 0)
    , 2)
  ) AS invested_after,
  GREATEST(0, a.balance) AS current_after
FROM accounts a
WHERE a.userId = @userId
  AND a.type = 'INVESTMENT'
  AND a.isDeleted = 0
  AND a.name IN ('Gullak', 'Zerodha')   -- aur accounts chahiye to list badhao
ORDER BY a.name;

-- --------------------------------------------------------------------------
-- 2) UPDATE — jab preview sahi ho
-- --------------------------------------------------------------------------
START TRANSACTION;

UPDATE accounts a
SET
  a.investedAmount = GREATEST(
    0,
    ROUND(
      COALESCE((
        SELECT t.amount
        FROM transactions t
        WHERE t.userId = a.userId
          AND t.accountId = a.id
          AND t.isDeleted = 0
          AND t.title = 'Opening Balance'
        ORDER BY t.createdAt ASC, t.id ASC
        LIMIT 1
      ), 0)
      + COALESCE((
        SELECT SUM(
          CASE
            WHEN t.type = 'income' THEN t.amount
            WHEN t.type = 'transfer' AND t.targetAccountId = a.id THEN t.amount
            WHEN t.type = 'expense' THEN -t.amount
            WHEN t.type = 'transfer' AND t.accountId = a.id THEN -t.amount
            ELSE 0
          END
        )
        FROM transactions t
        WHERE t.userId = a.userId
          AND t.isDeleted = 0
          AND (t.accountId = a.id OR t.targetAccountId = a.id)
          AND NOT (t.title = 'Opening Balance' AND t.accountId = a.id)
      ), 0)
    , 2)
  ),
  a.currentAmount = GREATEST(0, a.balance),
  a.updatedAt = NOW()
WHERE a.userId = @userId
  AND a.type = 'INVESTMENT'
  AND a.isDeleted = 0
  AND a.name IN ('Gullak', 'Zerodha');

-- Verify
SELECT id, name, balance, investedAmount, currentAmount, updatedAt
FROM accounts
WHERE userId = @userId
  AND type = 'INVESTMENT'
  AND isDeleted = 0
  AND name IN ('Gullak', 'Zerodha')
ORDER BY name;

-- Theek ho to:
COMMIT;
-- Galat ho to:
-- ROLLBACK;
