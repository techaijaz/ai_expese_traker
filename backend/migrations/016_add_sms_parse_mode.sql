ALTER TABLE settings
ADD COLUMN smsParseMode ENUM('regex', 'ai') NOT NULL DEFAULT 'regex';
