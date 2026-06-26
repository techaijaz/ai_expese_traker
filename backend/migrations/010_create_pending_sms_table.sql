CREATE TABLE IF NOT EXISTS pending_sms_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    publicId VARCHAR(36) UNIQUE NOT NULL,
    user_id BIGINT NOT NULL,
    sender VARCHAR(255),
    sms_content TEXT NOT NULL,
    parsed_amount DECIMAL(15, 2),
    parsed_type ENUM('expense', 'income'),
    merchant VARCHAR(255),
    status ENUM('PENDING', 'APPROVED', 'REJECTED') DEFAULT 'PENDING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
