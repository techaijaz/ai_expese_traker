CREATE TABLE IF NOT EXISTS system_settings (
  setting_key VARCHAR(255) PRIMARY KEY,
  setting_value JSON,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insert default settings
INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES 
('activePaymentGateway', '"manual"'),
('manualPaymentInfo', '{"bankName": "Bank of World", "accountNumber": "0000000000", "ifsc": "BW00000", "upiId": "admin@upi", "instructions": "Please transfer the exact amount and upload the screenshot."}');
