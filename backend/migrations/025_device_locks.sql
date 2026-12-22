CREATE TABLE IF NOT EXISTS `device_locks` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `userId` bigint(20) NOT NULL,
  `credentialId` varchar(512) NOT NULL,
  `publicKey` text NOT NULL,
  `counter` bigint(20) NOT NULL DEFAULT 0,
  `transports` varchar(100) DEFAULT NULL,
  `idleSeconds` int(11) NOT NULL DEFAULT 0,
  `unlockedUntil` datetime DEFAULT NULL,
  `createdAt` datetime NOT NULL,
  PRIMARY KEY (`id`),
  KEY `userId` (`userId`),
  CONSTRAINT `device_locks_user` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE
);
