CREATE TABLE IF NOT EXISTS `split_events` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `publicId` VARCHAR(36) NOT NULL UNIQUE,
    `name` VARCHAR(255) NOT NULL,
    `created_by` VARCHAR(36) NOT NULL,
    `admin` VARCHAR(36) NOT NULL,
    `status` ENUM('active', 'completed') DEFAULT 'active',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    `isDeleted` TINYINT(1) DEFAULT 0
);

CREATE TABLE IF NOT EXISTS `split_members` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `event_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NULL,
    `invite_email` VARCHAR(255) NULL,
    `invite_mobile` VARCHAR(20) NULL,
    `status` ENUM('pending', 'accepted', 'rejected') DEFAULT 'pending',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`event_id`) REFERENCES `split_events`(`publicId`) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS `split_transactions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `publicId` VARCHAR(36) NOT NULL UNIQUE,
    `event_id` VARCHAR(36) NOT NULL,
    `transaction_id` VARCHAR(36) NOT NULL,
    `paid_by` VARCHAR(36) NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    `isDeleted` TINYINT(1) DEFAULT 0,
    FOREIGN KEY (`event_id`) REFERENCES `split_events`(`publicId`) ON DELETE CASCADE
);
