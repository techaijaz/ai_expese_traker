CREATE TABLE IF NOT EXISTS `party_write_offs` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `publicId` varchar(36) NOT NULL,
  `userId` bigint(20) NOT NULL,
  `partyId` bigint(20) NOT NULL,
  `amount` decimal(15,2) NOT NULL,
  `date` date NOT NULL,
  `reason` varchar(200) DEFAULT NULL,
  `createdAt` datetime NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `publicId` (`publicId`),
  KEY `partyId` (`partyId`),
  KEY `userId` (`userId`),
  CONSTRAINT `party_write_offs_user` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `party_write_offs_party` FOREIGN KEY (`partyId`) REFERENCES `parties` (`id`) ON DELETE CASCADE
);
