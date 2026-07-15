-- Prod delta sync for userId=15 (run in Hostinger phpMyAdmin)
-- Missing transactions + account balance alignment
SET @userId := 15;

-- Ensure categories exist (by publicId)
INSERT INTO categories (publicId, userId, name, type, icon, isDeleted, createdAt, updatedAt)
SELECT '200b450c-6240-4d02-aae3-5f839476e771', @userId, 'Food & Groceries', 'EXPENSE', '🍔', 0, NOW(), NOW()
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM categories WHERE userId=@userId AND publicId='200b450c-6240-4d02-aae3-5f839476e771');

INSERT INTO categories (publicId, userId, name, type, icon, isDeleted, createdAt, updatedAt)
SELECT '269321a4-87af-40e7-b964-bfbb3f124381', @userId, 'Transfer', 'TRANSFER', 'null', 0, NOW(), NOW()
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM categories WHERE userId=@userId AND publicId='269321a4-87af-40e7-b964-bfbb3f124381');

INSERT INTO categories (publicId, userId, name, type, icon, isDeleted, createdAt, updatedAt)
SELECT '9f5942d6-58b7-4347-8c8f-fdf7ceaf20b2', @userId, 'Bills & Recharges', 'EXPENSE', '📱', 0, NOW(), NOW()
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM categories WHERE userId=@userId AND publicId='9f5942d6-58b7-4347-8c8f-fdf7ceaf20b2');

-- Missing transactions
-- Opening Balance (₹5408.55)
INSERT INTO transactions (publicId, userId, accountId, targetAccountId, categoryId, partyId, type, amount, title, notes, date, balanceSnapshot, isDeleted, createdAt, updatedAt)
SELECT '34935bf1-344b-46e8-89ae-9662bda0b545', @userId, (SELECT id FROM accounts WHERE userId=@userId AND publicId='c0cfb0c9-99fd-4883-963e-e4df4d1d3d6e' LIMIT 1), NULL, NULL, NULL, 'income', 5408.55, 'Opening Balance', 'Initial balance at account creation', '2026-07-14 23:02:24', 5408.55, 0, '2026-07-14 23:02:24', '2026-07-15 14:02:09'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM transactions x WHERE x.publicId='34935bf1-344b-46e8-89ae-9662bda0b545');

-- Opening Balance (₹1404.43)
INSERT INTO transactions (publicId, userId, accountId, targetAccountId, categoryId, partyId, type, amount, title, notes, date, balanceSnapshot, isDeleted, createdAt, updatedAt)
SELECT '8b8b7da0-2564-477a-a547-3109524a9637', @userId, (SELECT id FROM accounts WHERE userId=@userId AND publicId='dfd3bda5-c09e-4dcb-bb9a-f7099e66e26c' LIMIT 1), NULL, NULL, NULL, 'income', 1404.43, 'Opening Balance', 'Initial balance at account creation', '2026-07-14 23:05:05', 1404.43, 0, '2026-07-14 23:05:05', '2026-07-14 23:05:05'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM transactions x WHERE x.publicId='8b8b7da0-2564-477a-a547-3109524a9637');

-- gold purchase (₹200.00)
INSERT INTO transactions (publicId, userId, accountId, targetAccountId, categoryId, partyId, type, amount, title, notes, date, balanceSnapshot, isDeleted, createdAt, updatedAt)
SELECT '714237c1-8982-4f74-8ca9-cc0371be2603', @userId, (SELECT id FROM accounts WHERE userId=@userId AND publicId='c0cfb0c9-99fd-4883-963e-e4df4d1d3d6e' LIMIT 1), (SELECT id FROM accounts WHERE userId=@userId AND publicId='00febaea-0860-4bfc-8078-d4290f92f22a' LIMIT 1), (SELECT id FROM categories WHERE userId=@userId AND publicId='269321a4-87af-40e7-b964-bfbb3f124381' LIMIT 1), NULL, 'transfer', 200.00, 'gold purchase', '', '2026-07-12 18:30:00', 5208.55, 0, '2026-07-15 14:04:32', '2026-07-15 14:04:32'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM transactions x WHERE x.publicId='714237c1-8982-4f74-8ca9-cc0371be2603');

-- gullak (₹100.00)
INSERT INTO transactions (publicId, userId, accountId, targetAccountId, categoryId, partyId, type, amount, title, notes, date, balanceSnapshot, isDeleted, createdAt, updatedAt)
SELECT 'e704d33c-8534-45e0-87fe-157689739b7a', @userId, (SELECT id FROM accounts WHERE userId=@userId AND publicId='c0cfb0c9-99fd-4883-963e-e4df4d1d3d6e' LIMIT 1), (SELECT id FROM accounts WHERE userId=@userId AND publicId='00febaea-0860-4bfc-8078-d4290f92f22a' LIMIT 1), (SELECT id FROM categories WHERE userId=@userId AND publicId='269321a4-87af-40e7-b964-bfbb3f124381' LIMIT 1), NULL, 'transfer', 100.00, 'gullak', '', '2026-07-12 18:30:00', 5108.55, 0, '2026-07-15 14:05:06', '2026-07-15 14:05:41'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM transactions x WHERE x.publicId='e704d33c-8534-45e0-87fe-157689739b7a');

-- tissue paper (₹70.00)
INSERT INTO transactions (publicId, userId, accountId, targetAccountId, categoryId, partyId, type, amount, title, notes, date, balanceSnapshot, isDeleted, createdAt, updatedAt)
SELECT 'a0d3d422-72ee-4627-8f54-b7be016ce007', @userId, (SELECT id FROM accounts WHERE userId=@userId AND publicId='c0cfb0c9-99fd-4883-963e-e4df4d1d3d6e' LIMIT 1), NULL, (SELECT id FROM categories WHERE userId=@userId AND publicId='200b450c-6240-4d02-aae3-5f839476e771' LIMIT 1), NULL, 'expense', 70.00, 'tissue paper', '', '2026-07-13 18:30:00', 5038.55, 0, '2026-07-15 14:08:38', '2026-07-15 14:08:38'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM transactions x WHERE x.publicId='a0d3d422-72ee-4627-8f54-b7be016ce007');

-- gullak (₹200.00)
INSERT INTO transactions (publicId, userId, accountId, targetAccountId, categoryId, partyId, type, amount, title, notes, date, balanceSnapshot, isDeleted, createdAt, updatedAt)
SELECT '401a85b2-ddfb-4106-a7f8-6a7e3f4414c3', @userId, (SELECT id FROM accounts WHERE userId=@userId AND publicId='c0cfb0c9-99fd-4883-963e-e4df4d1d3d6e' LIMIT 1), (SELECT id FROM accounts WHERE userId=@userId AND publicId='00febaea-0860-4bfc-8078-d4290f92f22a' LIMIT 1), (SELECT id FROM categories WHERE userId=@userId AND publicId='269321a4-87af-40e7-b964-bfbb3f124381' LIMIT 1), NULL, 'transfer', 200.00, 'gullak', '', '2026-07-13 18:30:00', 4738.55, 0, '2026-07-15 14:09:02', '2026-07-15 14:12:05'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM transactions x WHERE x.publicId='401a85b2-ddfb-4106-a7f8-6a7e3f4414c3');

-- chandi gullak (₹100.00)
INSERT INTO transactions (publicId, userId, accountId, targetAccountId, categoryId, partyId, type, amount, title, notes, date, balanceSnapshot, isDeleted, createdAt, updatedAt)
SELECT '34d3daf5-f514-4465-9b12-7947a745db70', @userId, (SELECT id FROM accounts WHERE userId=@userId AND publicId='c0cfb0c9-99fd-4883-963e-e4df4d1d3d6e' LIMIT 1), (SELECT id FROM accounts WHERE userId=@userId AND publicId='00febaea-0860-4bfc-8078-d4290f92f22a' LIMIT 1), (SELECT id FROM categories WHERE userId=@userId AND publicId='269321a4-87af-40e7-b964-bfbb3f124381' LIMIT 1), NULL, 'transfer', 100.00, 'chandi gullak', '', '2026-07-13 18:30:00', 4738.55, 0, '2026-07-15 14:09:33', '2026-07-15 14:09:33'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM transactions x WHERE x.publicId='34d3daf5-f514-4465-9b12-7947a745db70');

-- lunch (₹82.00)
INSERT INTO transactions (publicId, userId, accountId, targetAccountId, categoryId, partyId, type, amount, title, notes, date, balanceSnapshot, isDeleted, createdAt, updatedAt)
SELECT 'a2c3149b-b420-4156-b74a-fb33d1d66b77', @userId, (SELECT id FROM accounts WHERE userId=@userId AND publicId='c0cfb0c9-99fd-4883-963e-e4df4d1d3d6e' LIMIT 1), NULL, (SELECT id FROM categories WHERE userId=@userId AND publicId='200b450c-6240-4d02-aae3-5f839476e771' LIMIT 1), NULL, 'expense', 82.00, 'lunch', '', '2026-07-13 18:30:00', 4656.55, 0, '2026-07-15 14:13:29', '2026-07-15 14:13:29'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM transactions x WHERE x.publicId='a2c3149b-b420-4156-b74a-fb33d1d66b77');

-- kabab roll (₹44.00)
INSERT INTO transactions (publicId, userId, accountId, targetAccountId, categoryId, partyId, type, amount, title, notes, date, balanceSnapshot, isDeleted, createdAt, updatedAt)
SELECT '441eb851-2455-4ea6-90d4-95f6be1a204b', @userId, (SELECT id FROM accounts WHERE userId=@userId AND publicId='c0cfb0c9-99fd-4883-963e-e4df4d1d3d6e' LIMIT 1), NULL, (SELECT id FROM categories WHERE userId=@userId AND publicId='200b450c-6240-4d02-aae3-5f839476e771' LIMIT 1), NULL, 'expense', 44.00, 'kabab roll', '', '2026-07-13 18:30:00', 4612.55, 0, '2026-07-15 14:13:51', '2026-07-15 14:13:51'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM transactions x WHERE x.publicId='441eb851-2455-4ea6-90d4-95f6be1a204b');

-- bsnl inter net bill (₹470.00)
INSERT INTO transactions (publicId, userId, accountId, targetAccountId, categoryId, partyId, type, amount, title, notes, date, balanceSnapshot, isDeleted, createdAt, updatedAt)
SELECT '28310f71-b07e-45a5-a5a8-f50361fc8a2f', @userId, (SELECT id FROM accounts WHERE userId=@userId AND publicId='c0cfb0c9-99fd-4883-963e-e4df4d1d3d6e' LIMIT 1), NULL, (SELECT id FROM categories WHERE userId=@userId AND publicId='9f5942d6-58b7-4347-8c8f-fdf7ceaf20b2' LIMIT 1), NULL, 'expense', 470.00, 'bsnl inter net bill', '', '2026-07-15 14:13:59', 4142.55, 0, '2026-07-15 14:14:56', '2026-07-15 14:14:56'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM transactions x WHERE x.publicId='28310f71-b07e-45a5-a5a8-f50361fc8a2f');

-- silver gullak (₹100.00)
INSERT INTO transactions (publicId, userId, accountId, targetAccountId, categoryId, partyId, type, amount, title, notes, date, balanceSnapshot, isDeleted, createdAt, updatedAt)
SELECT '882cb16e-576b-4db9-a672-6d36eb7f62fb', @userId, (SELECT id FROM accounts WHERE userId=@userId AND publicId='c0cfb0c9-99fd-4883-963e-e4df4d1d3d6e' LIMIT 1), (SELECT id FROM accounts WHERE userId=@userId AND publicId='00febaea-0860-4bfc-8078-d4290f92f22a' LIMIT 1), (SELECT id FROM categories WHERE userId=@userId AND publicId='269321a4-87af-40e7-b964-bfbb3f124381' LIMIT 1), NULL, 'transfer', 100.00, 'silver gullak', '', '2026-07-15 14:15:07', 4042.55, 0, '2026-07-15 14:15:31', '2026-07-15 14:15:31'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM transactions x WHERE x.publicId='882cb16e-576b-4db9-a672-6d36eb7f62fb');

-- gold gullak (₹200.00)
INSERT INTO transactions (publicId, userId, accountId, targetAccountId, categoryId, partyId, type, amount, title, notes, date, balanceSnapshot, isDeleted, createdAt, updatedAt)
SELECT '34da1170-637f-47b7-908f-c05d90151b08', @userId, (SELECT id FROM accounts WHERE userId=@userId AND publicId='c0cfb0c9-99fd-4883-963e-e4df4d1d3d6e' LIMIT 1), (SELECT id FROM accounts WHERE userId=@userId AND publicId='00febaea-0860-4bfc-8078-d4290f92f22a' LIMIT 1), (SELECT id FROM categories WHERE userId=@userId AND publicId='269321a4-87af-40e7-b964-bfbb3f124381' LIMIT 1), NULL, 'transfer', 200.00, 'gold gullak', '', '2026-07-15 14:15:33', 3842.55, 0, '2026-07-15 14:15:56', '2026-07-15 14:15:56'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM transactions x WHERE x.publicId='34da1170-637f-47b7-908f-c05d90151b08');

-- biryani (₹60.00)
INSERT INTO transactions (publicId, userId, accountId, targetAccountId, categoryId, partyId, type, amount, title, notes, date, balanceSnapshot, isDeleted, createdAt, updatedAt)
SELECT '27e29b90-a761-4013-b016-ccbf3715ff6a', @userId, (SELECT id FROM accounts WHERE userId=@userId AND publicId='c0cfb0c9-99fd-4883-963e-e4df4d1d3d6e' LIMIT 1), NULL, (SELECT id FROM categories WHERE userId=@userId AND publicId='200b450c-6240-4d02-aae3-5f839476e771' LIMIT 1), NULL, 'expense', 60.00, 'biryani', '', '2026-07-15 14:19:50', 3782.55, 0, '2026-07-15 14:20:09', '2026-07-15 14:20:09'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM transactions x WHERE x.publicId='27e29b90-a761-4013-b016-ccbf3715ff6a');

-- gluconD (₹85.00)
INSERT INTO transactions (publicId, userId, accountId, targetAccountId, categoryId, partyId, type, amount, title, notes, date, balanceSnapshot, isDeleted, createdAt, updatedAt)
SELECT '9f8a2cb9-d64b-409b-aa80-75c5ed29f2a1', @userId, (SELECT id FROM accounts WHERE userId=@userId AND publicId='c0cfb0c9-99fd-4883-963e-e4df4d1d3d6e' LIMIT 1), NULL, (SELECT id FROM categories WHERE userId=@userId AND publicId='200b450c-6240-4d02-aae3-5f839476e771' LIMIT 1), NULL, 'expense', 85.00, 'gluconD', '', '2026-07-15 14:20:11', 3697.55, 0, '2026-07-15 14:20:32', '2026-07-15 14:20:32'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM transactions x WHERE x.publicId='9f8a2cb9-d64b-409b-aa80-75c5ed29f2a1');

-- Account balances (match local)
UPDATE accounts SET balance=-11345.81, updatedAt=NOW() WHERE userId=@userId AND publicId='4f01fdb8-647e-4f72-9eca-a204ba17ff20' AND isDeleted=0; -- BOB
UPDATE accounts SET balance=1250.00, updatedAt=NOW() WHERE userId=@userId AND publicId='8e6da3b3-2d75-4e72-97a9-06369e278895' AND isDeleted=0; -- CASH
UPDATE accounts SET balance=18520.00, updatedAt=NOW() WHERE userId=@userId AND publicId='00febaea-0860-4bfc-8078-d4290f92f22a' AND isDeleted=0; -- Gullak
UPDATE accounts SET balance=-399.00, updatedAt=NOW() WHERE userId=@userId AND publicId='1c136623-3462-4e55-acf7-73aff9a47cb0' AND isDeleted=0; -- ICICI CC
UPDATE accounts SET balance=3697.55, updatedAt=NOW() WHERE userId=@userId AND publicId='c0cfb0c9-99fd-4883-963e-e4df4d1d3d6e' AND isDeleted=0; -- KOTAK
UPDATE accounts SET balance=-65060.35, updatedAt=NOW() WHERE userId=@userId AND publicId='677e7519-de3d-4536-9dec-e726655e3d3a' AND isDeleted=0; -- KOTAK CC
UPDATE accounts SET balance=-16121.38, updatedAt=NOW() WHERE userId=@userId AND publicId='9dccd1c5-7e3d-4932-a5f6-d56d694e690d' AND isDeleted=0; -- SBI CC
UPDATE accounts SET balance=1404.43, updatedAt=NOW() WHERE userId=@userId AND publicId='dfd3bda5-c09e-4dcb-bb9a-f7099e66e26c' AND isDeleted=0; -- UBI
UPDATE accounts SET balance=81390.00, updatedAt=NOW() WHERE userId=@userId AND publicId='a79d78bc-e2ad-4b7a-a562-8359d29eb970' AND isDeleted=0; -- Zerodha

SELECT 'accounts' t, COUNT(*) c FROM accounts WHERE userId=@userId AND isDeleted=0
UNION ALL SELECT 'transactions', COUNT(*) FROM transactions WHERE userId=@userId AND isDeleted=0;
