CREATE TABLE IF NOT EXISTS `sent_alerts` (
  `user_id` BIGINT NOT NULL,
  `alertKey` VARCHAR(120) NOT NULL,
  `createdAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `alertKey`),
  CONSTRAINT `fk_sent_alerts_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
);
