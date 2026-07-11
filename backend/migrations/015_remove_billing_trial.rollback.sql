CREATE TABLE IF NOT EXISTS manual_payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  userId BIGINT(20) NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  plan VARCHAR(255) NOT NULL,
  period VARCHAR(255) NOT NULL,
  transactionId VARCHAR(255) NOT NULL,
  evidence TEXT,
  status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
  rejectionReason TEXT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS system_settings (
  setting_key VARCHAR(255) PRIMARY KEY,
  setting_value JSON,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES
('activePaymentGateway', '"manual"'),
('manualPaymentInfo', '{"bankName": "Bank of World", "accountNumber": "0000000000", "ifsc": "BW00000", "upiId": "admin@upi", "instructions": "Please transfer the exact amount and upload the screenshot."}');

ALTER TABLE users
  ADD COLUMN plan VARCHAR(50) DEFAULT 'basic' AFTER role,
  ADD COLUMN trialStart DATETIME DEFAULT NULL AFTER lastLoginAt,
  ADD COLUMN trialEnd DATETIME DEFAULT NULL AFTER trialStart,
  ADD COLUMN isTrialUsed TINYINT(1) DEFAULT 0 AFTER trialEnd;
