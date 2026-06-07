-- Migration 007: Add country and timezone columns to users table
-- Run this on PRODUCTION DB (u656384202_aiexpenser) via phpMyAdmin or MySQL CLI
-- Date: 2026-06-07

ALTER TABLE `users`
  ADD COLUMN IF NOT EXISTS `country` VARCHAR(100) NULL DEFAULT NULL AFTER `phoneNumber`,
  ADD COLUMN IF NOT EXISTS `timezone` VARCHAR(100) NULL DEFAULT NULL AFTER `country`;
