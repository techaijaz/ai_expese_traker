CREATE TABLE IF NOT EXISTS `user_ai_usage` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` BIGINT NOT NULL,
    `usage_date` DATE NOT NULL,
    `request_count` INT DEFAULT 0,
    UNIQUE KEY `user_date_unique` (`user_id`, `usage_date`),
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
