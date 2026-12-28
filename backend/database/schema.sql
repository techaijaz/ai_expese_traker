-- MariaDB dump 10.19  Distrib 10.4.27-MariaDB, for Win64 (AMD64)
--
-- Host: localhost    Database: ai_expenser
-- ------------------------------------------------------
-- Server version	10.4.27-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `accounts`
--

DROP TABLE IF EXISTS `accounts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `accounts` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `publicId` varchar(36) NOT NULL,
  `userId` bigint(20) NOT NULL,
  `name` varchar(255) NOT NULL,
  `type` enum('BANK','CASH','CREDIT_CARD','INVESTMENT','WALLET') NOT NULL,
  `isCash` tinyint(1) DEFAULT 0,
  `accountNumber` varchar(255) DEFAULT '',
  `balance` decimal(15,2) DEFAULT 0.00,
  `creditLimit` decimal(15,2) DEFAULT 0.00,
  `statementDay` int(11) DEFAULT NULL,
  `dueDay` int(11) DEFAULT NULL,
  `lastBillAmount` decimal(15,2) DEFAULT NULL,
  `lastBillDate` date DEFAULT NULL,
  `currency` varchar(10) DEFAULT 'INR',
  `isActive` tinyint(1) DEFAULT 1,
  `isDefault` tinyint(1) DEFAULT 0,
  `isDeleted` tinyint(1) DEFAULT 0,
  `icon` varchar(255) DEFAULT NULL,
  `lastSyncAt` datetime DEFAULT NULL,
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  `investedAmount` decimal(15,2) DEFAULT 0.00,
  `currentAmount` decimal(15,2) DEFAULT 0.00,
  `creditCardType` varchar(50) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `publicId` (`publicId`),
  KEY `userId` (`userId`),
  CONSTRAINT `accounts_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=57 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `assets`
--

DROP TABLE IF EXISTS `assets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `assets` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `publicId` varchar(36) NOT NULL,
  `userId` bigint(20) NOT NULL,
  `name` varchar(255) NOT NULL,
  `type` enum('GOLD','SILVER','VEHICLE','REAL_ESTATE','LAND','OTHER') NOT NULL,
  `quantity` decimal(18,4) NOT NULL DEFAULT 1,
  `unit` varchar(16) DEFAULT NULL,
  `variety` varchar(16) DEFAULT NULL,
  `salePercent` decimal(5,2) DEFAULT NULL,
  `currentValue` decimal(15,2) NOT NULL,
  `initialValue` decimal(15,2) DEFAULT 0.00,
  `acquiredAt` datetime DEFAULT current_timestamp(),
  `description` text DEFAULT NULL,
  `isDeleted` tinyint(1) DEFAULT 0,
  `createdAt` datetime NOT NULL DEFAULT current_timestamp(),
  `updatedAt` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `transactionId` bigint(20) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `publicId` (`publicId`),
  KEY `userId` (`userId`),
  KEY `transactionId` (`transactionId`),
  CONSTRAINT `assets_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `assets_ibfk_2` FOREIGN KEY (`transactionId`) REFERENCES `transactions` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `asset_rates`
--

DROP TABLE IF EXISTS `asset_rates`;
CREATE TABLE `asset_rates` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `userId` bigint(20) NOT NULL,
  `type` enum('GOLD','SILVER') NOT NULL,
  `variety` varchar(16) NOT NULL,
  `ratePerUnit` decimal(15,2) NOT NULL,
  `updatedAt` datetime NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `user_type_variety` (`userId`,`type`,`variety`),
  CONSTRAINT `asset_rates_user` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Table structure for table `budget_periods`
--

DROP TABLE IF EXISTS `budget_periods`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `budget_periods` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `publicId` varchar(36) NOT NULL,
  `userId` bigint(20) NOT NULL,
  `budgetId` bigint(20) NOT NULL,
  `month` int(11) NOT NULL,
  `year` int(11) NOT NULL,
  `allocatedAmount` decimal(15,2) NOT NULL,
  `spentAmount` decimal(15,2) DEFAULT 0.00,
  `isAlertSent` tinyint(1) DEFAULT 0,
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `publicId` (`publicId`),
  UNIQUE KEY `unique_budget_period` (`userId`,`budgetId`,`month`,`year`),
  KEY `budgetId` (`budgetId`),
  CONSTRAINT `budget_periods_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `budget_periods_ibfk_2` FOREIGN KEY (`budgetId`) REFERENCES `budgets` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `budgets`
--

DROP TABLE IF EXISTS `budgets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `budgets` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `publicId` varchar(36) NOT NULL,
  `userId` bigint(20) NOT NULL,
  `categoryId` bigint(20) NOT NULL,
  `amount` decimal(15,2) NOT NULL,
  `period` enum('Weekly','Monthly','Quarterly','Yearly') DEFAULT 'Monthly',
  `alertThreshold` int(11) DEFAULT 80,
  `rollover` tinyint(1) DEFAULT 0,
  `notes` text DEFAULT NULL,
  `isActive` tinyint(1) DEFAULT 1,
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `publicId` (`publicId`),
  KEY `userId` (`userId`),
  KEY `categoryId` (`categoryId`),
  CONSTRAINT `budgets_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `budgets_ibfk_2` FOREIGN KEY (`categoryId`) REFERENCES `categories` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `categories`
--

DROP TABLE IF EXISTS `categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `categories` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `publicId` varchar(36) NOT NULL,
  `userId` bigint(20) NOT NULL,
  `name` varchar(255) NOT NULL,
  `type` enum('EXPENSE','INCOME','TRANSFER') NOT NULL,
  `icon` varchar(255) DEFAULT NULL,
  `isDeleted` tinyint(1) DEFAULT 0,
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  `parentId` bigint(20) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `publicId` (`publicId`),
  KEY `userId` (`userId`),
  KEY `parentId` (`parentId`),
  CONSTRAINT `categories_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `categories_ibfk_2` FOREIGN KEY (`parentId`) REFERENCES `categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=66 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `data_exports`
--

DROP TABLE IF EXISTS `data_exports`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `data_exports` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `userId` bigint(20) NOT NULL,
  `source` varchar(50) NOT NULL,
  `format` varchar(10) NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `userId` (`userId`),
  CONSTRAINT `data_exports_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `formal_loans`
--

DROP TABLE IF EXISTS `formal_loans`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `formal_loans` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `publicId` varchar(36) NOT NULL,
  `userId` bigint(20) NOT NULL,
  `bankName` varchar(255) NOT NULL,
  `loanType` enum('HOME','CAR','PERSONAL','EDUCATION','BUSINESS','OTHER') DEFAULT 'PERSONAL',
  `principal` decimal(15,2) NOT NULL,
  `interestRate` decimal(5,2) NOT NULL,
  `tenureMonths` int(11) NOT NULL,
  `startDate` date NOT NULL,
  `emiAmount` decimal(15,2) NOT NULL,
  `totalRepayment` decimal(15,2) DEFAULT NULL,
  `totalInterest` decimal(15,2) DEFAULT NULL,
  `outstandingBalance` decimal(15,2) DEFAULT NULL,
  `associatedAccountId` bigint(20) DEFAULT NULL,
  `status` enum('ACTIVE','CLOSED') DEFAULT 'ACTIVE',
  `isDeleted` tinyint(1) DEFAULT 0,
  `createdAt` datetime NOT NULL DEFAULT current_timestamp(),
  `updatedAt` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `publicId` (`publicId`),
  KEY `userId` (`userId`),
  KEY `associatedAccountId` (`associatedAccountId`),
  CONSTRAINT `formal_loans_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `formal_loans_ibfk_2` FOREIGN KEY (`associatedAccountId`) REFERENCES `accounts` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `loan_schedules`
--

DROP TABLE IF EXISTS `loan_schedules`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `loan_schedules` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `publicId` varchar(36) NOT NULL,
  `userId` bigint(20) NOT NULL,
  `loanId` bigint(20) NOT NULL,
  `installmentNo` int(11) NOT NULL,
  `dueDate` date NOT NULL,
  `emiAmount` decimal(15,2) NOT NULL,
  `principalComponent` decimal(15,2) NOT NULL,
  `interestComponent` decimal(15,2) NOT NULL,
  `remainingBalance` decimal(15,2) NOT NULL,
  `status` enum('PENDING','PAID') DEFAULT 'PENDING',
  `paidAt` datetime DEFAULT NULL,
  `transactionId` bigint(20) DEFAULT NULL,
  `createdAt` datetime NOT NULL DEFAULT current_timestamp(),
  `updatedAt` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `publicId` (`publicId`),
  KEY `userId` (`userId`),
  KEY `loanId` (`loanId`),
  KEY `transactionId` (`transactionId`),
  CONSTRAINT `loan_schedules_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `loan_schedules_ibfk_2` FOREIGN KEY (`loanId`) REFERENCES `formal_loans` (`id`) ON DELETE CASCADE,
  CONSTRAINT `loan_schedules_ibfk_3` FOREIGN KEY (`transactionId`) REFERENCES `transactions` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=79 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `loans`
--

DROP TABLE IF EXISTS `loans`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `loans` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `publicId` varchar(36) NOT NULL,
  `userId` bigint(20) NOT NULL,
  `partyId` bigint(20) DEFAULT NULL,
  `accountId` bigint(20) DEFAULT NULL,
  `transactionId` bigint(20) DEFAULT NULL,
  `amount` decimal(15,2) NOT NULL,
  `type` enum('LENT','BORROWED') NOT NULL,
  `status` enum('PENDING','PAID') DEFAULT 'PENDING',
  `date` datetime NOT NULL,
  `dueDate` datetime DEFAULT NULL,
  `interestRate` decimal(5,2) DEFAULT 0.00,
  `isDeleted` tinyint(1) DEFAULT 0,
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `publicId` (`publicId`),
  KEY `userId` (`userId`),
  KEY `partyId` (`partyId`),
  KEY `accountId` (`accountId`),
  KEY `transactionId` (`transactionId`),
  CONSTRAINT `loans_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `loans_ibfk_2` FOREIGN KEY (`partyId`) REFERENCES `parties` (`id`) ON DELETE SET NULL,
  CONSTRAINT `loans_ibfk_3` FOREIGN KEY (`accountId`) REFERENCES `accounts` (`id`) ON DELETE SET NULL,
  CONSTRAINT `loans_ibfk_4` FOREIGN KEY (`transactionId`) REFERENCES `transactions` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--

--
-- Table structure for table `migrations_log`
--

DROP TABLE IF EXISTS `migrations_log`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `migrations_log` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `migration_name` varchar(255) NOT NULL,
  `applied_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `parties`
--

DROP TABLE IF EXISTS `parties`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `parties` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `publicId` varchar(36) NOT NULL,
  `userId` bigint(20) NOT NULL,
  `name` varchar(255) NOT NULL,
  `relation` varchar(255) DEFAULT NULL,
  `netDebt` decimal(15,2) DEFAULT 0.00,
  `phone` varchar(20) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `isNpa` tinyint(1) NOT NULL DEFAULT 0,
  `closedAt` date DEFAULT NULL,
  `closedReason` varchar(200) DEFAULT NULL,
  `isDeleted` tinyint(1) DEFAULT 0,
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `publicId` (`publicId`),
  KEY `userId` (`userId`),
  CONSTRAINT `parties_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

DROP TABLE IF EXISTS `party_write_offs`;
CREATE TABLE `party_write_offs` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `recurring_transactions`
--

DROP TABLE IF EXISTS `recurring_transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `recurring_transactions` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `publicId` varchar(36) NOT NULL,
  `userId` bigint(20) NOT NULL,
  `title` varchar(100) NOT NULL,
  `amount` decimal(15,2) NOT NULL,
  `type` enum('INCOME','EXPENSE','TRANSFER') NOT NULL,
  `frequency` enum('DAILY','WEEKLY','MONTHLY','QUARTERLY','YEARLY') NOT NULL,
  `startDate` datetime NOT NULL,
  `nextDueDate` datetime NOT NULL,
  `categoryId` bigint(20) DEFAULT NULL,
  `accountId` bigint(20) NOT NULL,
  `toAccountId` bigint(20) DEFAULT NULL,
  `status` tinyint(1) DEFAULT 1,
  `entryType` enum('auto','manual') DEFAULT 'auto',
  `notes` varchar(250) DEFAULT NULL,
  `lastProcessedAt` datetime DEFAULT NULL,
  `createdAt` datetime NOT NULL DEFAULT current_timestamp(),
  `updatedAt` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `publicId` (`publicId`),
  KEY `userId` (`userId`),
  KEY `accountId` (`accountId`),
  KEY `categoryId` (`categoryId`),
  KEY `toAccountId` (`toAccountId`),
  CONSTRAINT `recurring_transactions_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `recurring_transactions_ibfk_2` FOREIGN KEY (`accountId`) REFERENCES `accounts` (`id`) ON DELETE CASCADE,
  CONSTRAINT `recurring_transactions_ibfk_3` FOREIGN KEY (`categoryId`) REFERENCES `categories` (`id`) ON DELETE SET NULL,
  CONSTRAINT `recurring_transactions_ibfk_4` FOREIGN KEY (`toAccountId`) REFERENCES `accounts` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `settings`
--

DROP TABLE IF EXISTS `settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `settings` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `publicId` varchar(36) NOT NULL,
  `userId` bigint(20) NOT NULL,
  `language` varchar(10) DEFAULT 'en',
  `currency` varchar(10) DEFAULT 'INR',
  `dateFormat` varchar(20) DEFAULT 'DD/MM/YYYY',
  `decimalPlaces` int(11) DEFAULT 2,
  `theme` varchar(20) DEFAULT 'dark',
  `accentColor` varchar(50) DEFAULT 'lightblue',
  `fiscalYear` varchar(20) DEFAULT 'APR-MAR',
  `smsParseMode` enum('regex','ai') NOT NULL DEFAULT 'regex',
  `createdAt` datetime NOT NULL DEFAULT current_timestamp(),
  `updatedAt` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `publicId` (`publicId`),
  UNIQUE KEY `userId` (`userId`),
  CONSTRAINT `settings_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--

--
-- Table structure for table `transactions`
--

DROP TABLE IF EXISTS `transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `transactions` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `publicId` varchar(36) NOT NULL,
  `userId` bigint(20) NOT NULL,
  `accountId` bigint(20) NOT NULL,
  `targetAccountId` bigint(20) DEFAULT NULL,
  `categoryId` bigint(20) DEFAULT NULL,
  `partyId` bigint(20) DEFAULT NULL,
  `type` enum('expense','income','transfer','debt','repayment') NOT NULL,
  `amount` decimal(15,2) NOT NULL,
  `title` varchar(255) NOT NULL,
  `date` datetime NOT NULL,
  `balanceSnapshot` decimal(15,2) DEFAULT NULL,
  `targetBalanceSnapshot` decimal(15,2) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `tags` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`tags`)),
  `billUrl` varchar(255) DEFAULT NULL,
  `pendingStatus` tinyint(1) DEFAULT 0,
  `debtType` varchar(50) DEFAULT NULL,
  `dueDate` datetime DEFAULT NULL,
  `interestRate` decimal(5,2) DEFAULT 0.00,
  `recurringId` bigint(20) DEFAULT NULL,
  `isDeleted` tinyint(1) DEFAULT 0,
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `publicId` (`publicId`),
  KEY `userId` (`userId`),
  KEY `accountId` (`accountId`),
  KEY `targetAccountId` (`targetAccountId`),
  KEY `categoryId` (`categoryId`),
  KEY `partyId` (`partyId`),
  KEY `recurringId` (`recurringId`),
  CONSTRAINT `transactions_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `transactions_ibfk_2` FOREIGN KEY (`accountId`) REFERENCES `accounts` (`id`) ON DELETE CASCADE,
  CONSTRAINT `transactions_ibfk_3` FOREIGN KEY (`targetAccountId`) REFERENCES `accounts` (`id`) ON DELETE SET NULL,
  CONSTRAINT `transactions_ibfk_4` FOREIGN KEY (`categoryId`) REFERENCES `categories` (`id`) ON DELETE SET NULL,
  CONSTRAINT `transactions_ibfk_5` FOREIGN KEY (`partyId`) REFERENCES `parties` (`id`) ON DELETE SET NULL,
  CONSTRAINT `transactions_ibfk_6` FOREIGN KEY (`recurringId`) REFERENCES `recurring_transactions` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=54 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `users` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `publicId` varchar(36) NOT NULL,
  `firstName` varchar(255) DEFAULT NULL,
  `lastName` varchar(255) DEFAULT NULL,
  `email` varchar(255) NOT NULL,
  `phoneNumber` varchar(20) DEFAULT NULL,
  `password` varchar(255) NOT NULL,
  `role` varchar(50) DEFAULT 'user',
  `isBlocked` tinyint(1) DEFAULT 0,
  `preferences` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`preferences`)),
  `onboardingDone` tinyint(1) DEFAULT 0,
  `setBasicDetails` tinyint(1) DEFAULT 0,
  `isAccountConfirmed` tinyint(1) DEFAULT 0,
  `accountConfirmationToken` varchar(255) DEFAULT NULL,
  `accountConfirmationCode` varchar(255) DEFAULT NULL,
  `passwordResetToken` varchar(255) DEFAULT NULL,
  `passwordResetExpiry` bigint(20) DEFAULT NULL,
  `refreshToken` varchar(255) DEFAULT NULL,
  `consent` tinyint(1) DEFAULT 0,
  `lastLoginAt` datetime DEFAULT NULL,
  `googleId` varchar(255) DEFAULT NULL,
  `avatar` varchar(255) DEFAULT NULL,
  `hasPassword` tinyint(1) DEFAULT 1,
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  `isDeleted` tinyint(1) DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `publicId` (`publicId`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-06-01 12:39:42
