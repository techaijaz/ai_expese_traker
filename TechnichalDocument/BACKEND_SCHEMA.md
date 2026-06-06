# AIEXPENSER – Backend Database Schema Document

This document defines the complete backend database schema, authentication/session management flow, data ownership rules, and permissions matrix for the **AIEXPENSER – Smart Finance Dashboard** monolithic application.

---

## 1. Database Overview

- **Database Engine:** MySQL 8.0+ / MariaDB 10.4+
- **Charset / Collation:** `utf8mb4` / `utf8mb4_general_ci`
- **Architectural Patterns:**
  - **Sequential Integer Primary Keys (`id`):** Internal database keys use auto-incremented `bigint(20)` for performance, index optimization, and foreign key stability.
  - **UUID Public Keys (`publicId`):** External APIs and frontend client routes use `varchar(36)` (UUID v4) to prevent URL resource enumeration and ID-scraping security vulnerabilities.
  - **MySQL Booleans:** Booleans are stored as `tinyint(1)` (values `0` or `1`) to avoid serialization and type-casting discrepancies across different Node.js database drivers.
  - **Temporal Fields:** All operational tables track creation and modification dates using UTC `datetime` or `timestamp`.

---

## 2. Authentication & Session Architecture

AIEXPENSER uses a secure, stateless hybrid token authentication architecture combining credentials (email/password) and Google OAuth2.0 federation.

```
Credential Registry Flow:
User Signup -> Email & Password -> Bcrypt Hash (Salt: 10) -> Verification Token -> Email Sent
User Verification -> Click activation link -> Update users.isAccountConfirmed = 1

Session Generation:
1. Client POSTs credentials or Google Token to Server.
2. Server validates user account state (isBlocked = 0, isAccountConfirmed = 1).
3. Server generates:
   - Access Token: JWT containing payload { userId, publicId, email, role, plan }.
     - Signature: Sign-encrypted with JWT_SECRET.
     - Lifespan: 15-30 minutes.
   - Refresh Token: JWT containing payload { userId }.
     - Signature: Sign-encrypted with REFRESH_SECRET.
     - Lifespan: 7-30 days.
4. Server saves Refresh Token hash in users.refreshToken.
5. Tokens dispatched:
   - Access Token: HttpOnly, Secure, SameSite=Lax Cookie (preventing XSS access).
   - Refresh Token: Stored in HttpOnly Cookie or secure server-validated response header.

Session Verification:
- incoming requests -> Check JWT Cookie -> Decode payload -> Authorize request.
- JWT Expired -> Client calls /users/refresh -> Server fetches users.refreshToken -> Matches input -> Issues new Access Token.
- Logout -> Clears cookies & updates users.refreshToken = NULL.
```

---

## 3. Data Ownership & Security Rules

To ensure strict multi-tenant isolation within the monolithic architecture:
1. **Row-Level Partitioning:** Every primary operational table contains a `userId` column mapping to `users.id` as a foreign key constraint.
2. **Access Control Verification Middleware:** All controller methods in the REST API enforce that the query scope includes the authenticated user's ID:
   ```sql
   SELECT * FROM accounts WHERE publicId = ? AND userId = ?;
   ```
3. **Cascading Deletes:** Foreign keys utilize `ON DELETE CASCADE` constraints so that when a user deletes their account, all associated resources (accounts, transactions, assets, loans, budgets, settings) are automatically purged from the database.
4. **Referential Integrity Constraints:** Critical lookup links (e.g. category, party, transaction references on loans or assets) use `ON DELETE SET NULL` to preserve transactions history even if parent categories or counterparties are deleted.

---

## 4. Database Tables Directory

### 4.1 Table: `users`
Stores user profile, authentication credentials, onboarding details, and subscription tiers.

* **Primary Key:** `id` (`bigint(20)` AUTO_INCREMENT)
* **Unique Keys:** `publicId`, `email`
* **Indexes:** 
  - `idx_users_email` ON `email` (B-TREE) - For authentication lookups.
  - `idx_users_publicId` ON `publicId` (HASH/B-TREE) - For API queries.

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint(20)` | No | *None (AI)* | Internal primary identifier. |
| `publicId` | `varchar(36)` | No | *None* | UUID v4 for external client identification. |
| `firstName` | `varchar(255)` | Yes | `NULL` | User's first name. |
| `lastName` | `varchar(255)` | Yes | `NULL` | User's last name. |
| `email` | `varchar(255)` | No | *None* | User's email address (lowercase). |
| `phoneNumber` | `varchar(20)` | Yes | `NULL` | Contact phone number. |
| `password` | `varchar(255)` | No | *None* | Salted Bcrypt hash of password. |
| `role` | `varchar(50)` | Yes | `'user'` | Role for authorization (`'user'`, `'admin'`). |
| `isBlocked` | `tinyint(1)` | Yes | `0` | Flag to suspend access (1 = blocked). |
| `plan` | `varchar(50)` | Yes | `'basic'` | Subscription tier (`'basic'`, `'pro'`). |
| `preferences` | `longtext (JSON)` | Yes | `NULL` | Dynamic JSON block of custom preferences. |
| `onboardingDone` | `tinyint(1)` | Yes | `0` | Flags if user completed onboarding (1 = done). |
| `setBasicDetails` | `tinyint(1)` | Yes | `0` | Flags if basic profile details are set. |
| `isAccountConfirmed`| `tinyint(1)` | Yes | `0` | Email verification flag (1 = confirmed). |
| `accountConfirmationToken` | `varchar(255)`| Yes | `NULL` | Token sent in confirmation emails. |
| `accountConfirmationCode` | `varchar(255)`| Yes | `NULL` | Fallback verification code. |
| `passwordResetToken` | `varchar(255)` | Yes | `NULL` | Password recovery verification token. |
| `passwordResetExpiry`| `bigint(20)` | Yes | `NULL` | Expiration timestamp of password reset token. |
| `refreshToken` | `varchar(255)` | Yes | `NULL` | Current active session refresh token. |
| `consent` | `tinyint(1)` | Yes | `0` | Captures cookie/privacy terms consent (1 = accepted). |
| `lastLoginAt` | `datetime` | Yes | `NULL` | Date and time of the last login event. |
| `trialStart` | `datetime` | Yes | `NULL` | Start timestamp of Pro trial. |
| `trialEnd` | `datetime` | Yes | `NULL` | End timestamp of Pro trial. |
| `isTrialUsed` | `tinyint(1)` | Yes | `0` | Track if user already utilized Pro trial (1 = used). |
| `googleId` | `varchar(255)` | Yes | `NULL` | Google OAuth Unique Subject identifier. |
| `avatar` | `varchar(255)` | Yes | `NULL` | URL path to user profile image. |
| `hasPassword` | `tinyint(1)` | Yes | `1` | Checks if password login is set up (OAuth signups). |
| `isDeleted` | `tinyint(1)` | Yes | `0` | Soft delete flag (1 = deleted). |
| `createdAt` | `datetime` | No | *None* | Record creation timestamp. |
| `updatedAt` | `datetime` | No | *None* | Last update timestamp. |

---

### 4.2 Table: `accounts`
Tracks liquid cash assets, credit card balances, investment accounts, and credit limits.

* **Primary Key:** `id` (`bigint(20)` AUTO_INCREMENT)
* **Unique Keys:** `publicId`
* **Foreign Keys:**
  - `userId` REFERENCES `users(id)` ON DELETE CASCADE
* **Indexes:**
  - `idx_accounts_userId` ON `userId` (B-TREE) - For listing user wallets.
  - `idx_accounts_publicId` ON `publicId` (HASH) - For direct wallet operations.

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint(20)` | No | *None (AI)* | Internal identifier. |
| `publicId` | `varchar(36)` | No | *None* | UUID v4. |
| `userId` | `bigint(20)` | No | *None* | Owner ID. |
| `name` | `varchar(255)` | No | *None* | Friendly name (e.g. "HDFC Savings"). |
| `type` | `enum('BANK', 'CASH', 'CREDIT_CARD', 'INVESTMENT', 'WALLET')` | No | *None* | Account type. |
| `isCash` | `tinyint(1)` | Yes | `0` | Identifies cash-in-hand vs institutional funds. |
| `accountNumber` | `varchar(255)` | Yes | `''` | Masked or actual account/card identifier number. |
| `balance` | `decimal(15,2)` | Yes | `0.00` | Current balance (signed, negative for CC dues). |
| `creditLimit` | `decimal(15,2)` | Yes | `0.00` | Max credit cap (only for CREDIT_CARD). |
| `statementDay` | `int(11)` | Yes | `NULL` | Card statement cycle day (1-31). |
| `dueDay` | `int(11)` | Yes | `NULL` | Card payment due day (1-31). |
| `currency` | `varchar(10)` | Yes | `'INR'` | Wallet base currency. |
| `isActive` | `tinyint(1)` | Yes | `1` | Active state flag (1 = active). |
| `isDefault` | `tinyint(1)` | Yes | `0` | Main default wallet for primary transactions. |
| `isDeleted` | `tinyint(1)` | Yes | `0` | Soft delete flag (1 = deleted). |
| `icon` | `varchar(255)` | Yes | `NULL` | Lucide icon identifier string. |
| `lastSyncAt` | `datetime` | Yes | `NULL` | Tracking sync integrations updates. |
| `investedAmount` | `decimal(15,2)` | Yes | `0.00` | Investment baseline principal (INVESTMENT only). |
| `currentAmount` | `decimal(15,2)` | Yes | `0.00` | Investment current valuation (INVESTMENT only). |
| `creditCardType` | `varchar(50)` | Yes | `NULL` | Network type (Visa, Mastercard, RuPay). |
| `createdAt` | `datetime` | No | *None* | Date created. |
| `updatedAt` | `datetime` | No | *None* | Date updated. |

---

### 4.3 Table: `categories`
Hierarchical category taxonomy tree for logging transactions and structuring budgets.

* **Primary Key:** `id` (`bigint(20)` AUTO_INCREMENT)
* **Unique Keys:** `publicId`
* **Foreign Keys:**
  - `userId` REFERENCES `users(id)` ON DELETE CASCADE
  - `parentId` REFERENCES `categories(id)` ON DELETE SET NULL
* **Indexes:**
  - `idx_categories_user` ON `userId` (B-TREE)
  - `idx_categories_parent` ON `parentId` (B-TREE) - For nested child category lookups.

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint(20)` | No | *None (AI)* | Internal identifier. |
| `publicId` | `varchar(36)` | No | *None* | UUID v4. |
| `userId` | `bigint(20)` | No | *None* | Owner ID. |
| `name` | `varchar(255)` | No | *None* | Category label (e.g. "Dining Out"). |
| `type` | `enum('EXPENSE', 'INCOME', 'TRANSFER')` | No | *None* | Category type. |
| `icon` | `varchar(255)` | Yes | `NULL` | Lucide icon identifier string. |
| `parentId` | `bigint(20)` | Yes | `NULL` | Self-referencing link for nesting subcategories. |
| `isDeleted` | `tinyint(1)` | Yes | `0` | Soft delete flag. |
| `createdAt` | `datetime` | No | *None* | Creation date. |
| `updatedAt` | `datetime` | No | *None* | Modification date. |

---

### 4.4 Table: `transactions`
Double-entry transaction ledger. Record changes execute atomic balance modifications in target accounts.

* **Primary Key:** `id` (`bigint(20)` AUTO_INCREMENT)
* **Unique Keys:** `publicId`
* **Foreign Keys:**
  - `userId` REFERENCES `users(id)` ON DELETE CASCADE
  - `accountId` REFERENCES `accounts(id)` ON DELETE CASCADE
  - `targetAccountId` REFERENCES `accounts(id)` ON DELETE SET NULL
  - `categoryId` REFERENCES `categories(id)` ON DELETE SET NULL
  - `partyId` REFERENCES `parties(id)` ON DELETE SET NULL
  - `recurringId` REFERENCES `recurring_transactions(id)` ON DELETE SET NULL
* **Indexes:**
  - `idx_txn_user_date` ON (`userId`, `date` DESC) - Fast dashboard feed loading.
  - `idx_txn_account` ON `accountId` (B-TREE) - Statement filters.
  - `idx_txn_category` ON `categoryId` (B-TREE) - Budgeting calculations.
  - `idx_txn_party` ON `partyId` (B-TREE) - Peer-to-peer tracking.

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint(20)` | No | *None (AI)* | Internal identifier. |
| `publicId` | `varchar(36)` | No | *None* | UUID v4. |
| `userId` | `bigint(20)` | No | *None* | Owner ID. |
| `accountId` | `bigint(20)` | No | *None* | Main transaction account (source for expense/transfer, target for income). |
| `targetAccountId` | `bigint(20)` | Yes | `NULL` | Destination wallet (used only for `transfer`). |
| `categoryId` | `bigint(20)` | Yes | `NULL` | Budget taxonomy label link. |
| `partyId` | `bigint(20)` | Yes | `NULL` | Counterparty ID (used for P2P transactions). |
| `type` | `enum('expense', 'income', 'transfer', 'debt', 'repayment')` | No | *None* | Flow type. |
| `amount` | `decimal(15,2)` | No | *None* | Absolute numeric amount of the transaction. |
| `title` | `varchar(255)` | No | *None* | Transaction description summary. |
| `date` | `datetime` | No | *None* | Date of transaction event. |
| `balanceSnapshot` | `decimal(15,2)` | Yes | `NULL` | Main account balance immediately after transaction. |
| `targetBalanceSnapshot` | `decimal(15,2)` | Yes | `NULL` | Destination wallet balance after transaction. |
| `notes` | `text` | Yes | `NULL` | Expanded notes. |
| `tags` | `longtext (JSON)` | Yes | `NULL` | JSON array of tagging tokens (e.g. `["weekly", "groceries"]`). |
| `billUrl` | `varchar(255)` | Yes | `NULL` | S3/Local receipt capture image path. |
| `pendingStatus` | `tinyint(1)` | Yes | `0` | Checks if transaction is pending verification. |
| `debtType` | `varchar(50)` | Yes | `NULL` | Debt category (`LENT`, `BORROWED`, `REPAY_IN`, `REPAY_OUT`). |
| `dueDate` | `datetime` | Yes | `NULL` | Deadline for debts. |
| `interestRate` | `decimal(5,2)` | Yes | `0.00` | Informal interest rate (P2P loans). |
| `recurringId` | `bigint(20)` | Yes | `NULL` | Parent recurring scheduler template link. |
| `isDeleted` | `tinyint(1)` | Yes | `0` | Soft delete flag (allows simple reversal). |
| `createdAt` | `datetime` | No | *None* | Creation timestamp. |
| `updatedAt` | `datetime` | No | *None* | Last update timestamp. |

---

### 4.5 Table: `assets`
Tracks physical high-value holdings (Gold, Real Estate, Vehicles) and updates valuation indices.

* **Primary Key:** `id` (`bigint(20)` AUTO_INCREMENT)
* **Unique Keys:** `publicId`
* **Foreign Keys:**
  - `userId` REFERENCES `users(id)` ON DELETE CASCADE
  - `transactionId` REFERENCES `transactions(id)` ON DELETE SET NULL
* **Indexes:**
  - `idx_assets_userId` ON `userId` (B-TREE)
  - `idx_assets_transactionId` ON `transactionId` (B-TREE)

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint(20)` | No | *None (AI)* | Internal identifier. |
| `publicId` | `varchar(36)` | No | *None* | UUID v4. |
| `userId` | `bigint(20)` | No | *None* | Owner ID. |
| `name` | `varchar(255)` | No | *None* | Asset name. |
| `type` | `enum('GOLD', 'SILVER', 'VEHICLE', 'REAL_ESTATE', 'OTHER')` | No | *None* | Classification category. |
| `currentValue` | `decimal(15,2)` | No | *None* | Active market value of asset. |
| `initialValue` | `decimal(15,2)` | Yes | `0.00` | Purchase cost. |
| `acquiredAt` | `datetime` | Yes | `current_timestamp()`| Purchase date. |
| `description` | `text` | Yes | `NULL` | Specifications and details. |
| `isDeleted` | `tinyint(1)` | Yes | `0` | Soft delete flag. |
| `createdAt` | `datetime` | No | `current_timestamp()`| Record creation date. |
| `updatedAt` | `datetime` | No | `current_timestamp() ON UPDATE...`| Last updated date. |
| `transactionId` | `bigint(20)` | Yes | `NULL` | Original purchase expense ledger entry link. |

---

### 4.6 Table: `formal_loans`
Tracks formal bank loans, auto-calculating amortization timelines.

* **Primary Key:** `id` (`bigint(20)` AUTO_INCREMENT)
* **Unique Keys:** `publicId`
* **Foreign Keys:**
  - `userId` REFERENCES `users(id)` ON DELETE CASCADE
  - `associatedAccountId` REFERENCES `accounts(id)` ON DELETE SET NULL
* **Indexes:**
  - `idx_formal_loans_user` ON `userId` (B-TREE)
  - `idx_formal_loans_account` ON `associatedAccountId` (B-TREE)

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint(20)` | No | *None (AI)* | Internal identifier. |
| `publicId` | `varchar(36)` | No | *None* | UUID v4. |
| `userId` | `bigint(20)` | No | *None* | Debtor user ID. |
| `bankName` | `varchar(255)` | No | *None* | Lending institution (e.g. "SBI Bank"). |
| `loanType` | `enum('HOME', 'CAR', 'PERSONAL', 'EDUCATION', 'BUSINESS', 'OTHER')` | Yes | `'PERSONAL'` | Type of loan. |
| `principal` | `decimal(15,2)` | No | *None* | Original borrowing principal amount. |
| `interestRate` | `decimal(5,2)` | No | *None* | Annual interest rate percentage (e.g. `8.50`). |
| `tenureMonths` | `int(11)` | No | *None* | Total tenure duration of loan in months. |
| `startDate` | `date` | No | *None* | First payment cycle start date. |
| `emiAmount` | `decimal(15,2)` | No | *None* | Monthly Equated Monthly Installment. |
| `totalRepayment` | `decimal(15,2)` | Yes | `NULL` | Sum of all scheduled payments (Principal + Interest). |
| `totalInterest` | `decimal(15,2)` | Yes | `NULL` | Sum of total interest components. |
| `outstandingBalance` | `decimal(15,2)` | Yes | `NULL` | Remaining balance to pay. |
| `associatedAccountId` | `bigint(20)` | Yes | `NULL` | Link to cash/bank account for auto-debit. |
| `status` | `enum('ACTIVE', 'CLOSED')` | Yes | `'ACTIVE'` | Status of the loan. |
| `isDeleted` | `tinyint(1)` | Yes | `0` | Soft delete flag. |
| `createdAt` | `datetime` | No | `current_timestamp()`| Created date. |
| `updatedAt` | `datetime` | No | `current_timestamp() ON UPDATE...`| Updated date. |

---

### 4.7 Table: `loan_schedules`
Detailed amortization table for each formal loan installment.

* **Primary Key:** `id` (`bigint(20)` AUTO_INCREMENT)
* **Unique Keys:** `publicId`
* **Foreign Keys:**
  - `userId` REFERENCES `users(id)` ON DELETE CASCADE
  - `loanId` REFERENCES `formal_loans(id)` ON DELETE CASCADE
  - `transactionId` REFERENCES `transactions(id)` ON DELETE SET NULL
* **Indexes:**
  - `idx_schedules_loan_inst` ON (`loanId`, `installmentNo`) (B-TREE) - For tracking chronologies.
  - `idx_schedules_user_due` ON (`userId`, `dueDate`) (B-TREE) - For calendar warnings.

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint(20)` | No | *None (AI)* | Internal identifier. |
| `publicId` | `varchar(36)` | No | *None* | UUID v4. |
| `userId` | `bigint(20)` | No | *None* | Debtor user ID. |
| `loanId` | `bigint(20)` | No | *None* | Parent loan reference ID. |
| `installmentNo` | `int(11)` | No | *None* | Index of installment (e.g. `1` to `36`). |
| `dueDate` | `date` | No | *None* | Date payment is due. |
| `emiAmount` | `decimal(15,2)` | No | *None* | Total payment due for this installment. |
| `principalComponent` | `decimal(15,2)` | No | *None* | Amount going toward principal reduction. |
| `interestComponent` | `decimal(15,2)` | No | *None* | Amount going toward interest cost. |
| `remainingBalance` | `decimal(15,2)` | No | *None* | Outstanding principal after installment payment. |
| `status` | `enum('PENDING', 'PAID')` | Yes | `'PENDING'` | Installment payment status. |
| `paidAt` | `datetime` | Yes | `NULL` | DateTime payment occurred. |
| `transactionId` | `bigint(20)` | Yes | `NULL` | Associated payment transaction in ledger. |
| `createdAt` | `datetime` | No | `current_timestamp()`| Created date. |
| `updatedAt` | `datetime` | No | `current_timestamp() ON UPDATE...`| Updated date. |

---

### 4.8 Table: `loans` (P2P Debts)
Tracks informal lending and borrowing with counterparties.

* **Primary Key:** `id` (`bigint(20)` AUTO_INCREMENT)
* **Unique Keys:** `publicId`
* **Foreign Keys:**
  - `userId` REFERENCES `users(id)` ON DELETE CASCADE
  - `partyId` REFERENCES `parties(id)` ON DELETE SET NULL
  - `accountId` REFERENCES `accounts(id)` ON DELETE SET NULL
  - `transactionId` REFERENCES `transactions(id)` ON DELETE SET NULL
* **Indexes:**
  - `idx_loans_user` ON `userId` (B-TREE)
  - `idx_loans_party` ON `partyId` (B-TREE)

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint(20)` | No | *None (AI)* | Internal identifier. |
| `publicId` | `varchar(36)` | No | *None* | UUID v4. |
| `userId` | `bigint(20)` | No | *None* | Owner ID. |
| `partyId` | `bigint(20)` | Yes | `NULL` | Linked counterparty contact. |
| `accountId` | `bigint(20)` | Yes | `NULL` | Transaction funding wallet source. |
| `transactionId` | `bigint(20)` | Yes | `NULL` | Linked ledger double-entry transaction. |
| `amount` | `decimal(15,2)` | No | *None* | Loaned value. |
| `type` | `enum('LENT', 'BORROWED')` | No | *None* | Flow category. |
| `status` | `enum('PENDING', 'PAID')` | Yes | `'PENDING'` | Settlement state. |
| `date` | `datetime` | No | *None* | Lending/borrowing date. |
| `dueDate` | `datetime` | Yes | `NULL` | Repayment deadline date. |
| `interestRate` | `decimal(5,2)` | Yes | `0.00` | Simple interest percentage (annual). |
| `isDeleted` | `tinyint(1)` | Yes | `0` | Soft delete flag. |
| `createdAt` | `datetime` | No | *None* | Date created. |
| `updatedAt` | `datetime` | No | *None* | Date updated. |

---

### 4.9 Table: `parties` (Counterparties)
Registers contact details and aggregates peer-to-peer balance matrices.

* **Primary Key:** `id` (`bigint(20)` AUTO_INCREMENT)
* **Unique Keys:** `publicId`
* **Foreign Keys:**
  - `userId` REFERENCES `users(id)` ON DELETE CASCADE
* **Indexes:**
  - `idx_parties_user` ON `userId` (B-TREE)

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint(20)` | No | *None (AI)* | Internal identifier. |
| `publicId` | `varchar(36)` | No | *None* | UUID v4. |
| `userId` | `bigint(20)` | No | *None* | Owner ID. |
| `name` | `varchar(255)` | No | *None* | Full name of contact. |
| `relation` | `varchar(255)` | Yes | `NULL` | Relation class (Friend, Family, Vendor). |
| `netDebt` | `decimal(15,2)` | Yes | `0.00` | Calculated balance (+ means they owe user, - means user owes them). |
| `phone` | `varchar(20)` | Yes | `NULL` | Phone number. |
| `email` | `varchar(255)` | Yes | `NULL` | Email. |
| `isDeleted` | `tinyint(1)` | Yes | `0` | Soft delete flag. |
| `createdAt` | `datetime` | No | *None* | Date created. |
| `updatedAt` | `datetime` | No | *None* | Date updated. |

---

### 4.10 Table: `recurring_transactions`
Templates containing schedules for running recurring expenses, transfers, or income.

* **Primary Key:** `id` (`bigint(20)` AUTO_INCREMENT)
* **Unique Keys:** `publicId`
* **Foreign Keys:**
  - `userId` REFERENCES `users(id)` ON DELETE CASCADE
  - `accountId` REFERENCES `accounts(id)` ON DELETE CASCADE
  - `categoryId` REFERENCES `categories(id)` ON DELETE SET NULL
  - `toAccountId` REFERENCES `accounts(id)` ON DELETE SET NULL
* **Indexes:**
  - `idx_recurring_user` ON `userId` (B-TREE)
  - `idx_recurring_next` ON `nextDueDate` (B-TREE) - For cron processors.

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint(20)` | No | *None (AI)* | Internal identifier. |
| `publicId` | `varchar(36)` | No | *None* | UUID v4. |
| `userId` | `bigint(20)` | No | *None* | Owner ID. |
| `title` | `varchar(100)` | No | *None* | Scheduler transaction name. |
| `amount` | `decimal(15,2)` | No | *None* | Transaction amount. |
| `type` | `enum('INCOME', 'EXPENSE', 'TRANSFER')` | No | *None* | Transaction type. |
| `frequency` | `enum('DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY')` | No | *None* | Scheduling period frequency. |
| `startDate` | `datetime` | No | *None* | Schedule activation start date. |
| `nextDueDate` | `datetime` | No | *None* | Next scheduled execution date. |
| `categoryId` | `bigint(20)` | Yes | `NULL` | Category association. |
| `accountId` | `bigint(20)` | No | *None* | Funding account source. |
| `toAccountId` | `bigint(20)` | Yes | `NULL` | Destination account (TRANSFER only). |
| `status` | `tinyint(1)` | Yes | `1` | Enabled flag (1 = active schedule). |
| `entryType` | `enum('auto', 'manual')` | Yes | `'auto'` | Execution type (1 = automated cron, 0 = prompt user). |
| `notes` | `varchar(250)` | Yes | `NULL` | Description notes. |
| `lastProcessedAt`| `datetime` | Yes | `NULL` | Last execution date. |
| `createdAt` | `datetime` | No | `current_timestamp()`| Date created. |
| `updatedAt` | `datetime` | No | `current_timestamp() ON UPDATE...`| Date updated. |

---

### 4.11 Table: `budgets`
Enforces limits over categories during designated cycle periods.

* **Primary Key:** `id` (`bigint(20)` AUTO_INCREMENT)
* **Unique Keys:** `publicId`
* **Foreign Keys:**
  - `userId` REFERENCES `users(id)` ON DELETE CASCADE
  - `categoryId` REFERENCES `categories(id)` ON DELETE CASCADE
* **Indexes:**
  - `idx_budgets_user` ON `userId` (B-TREE)
  - `idx_budgets_category` ON `categoryId` (B-TREE)

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint(20)` | No | *None (AI)* | Internal identifier. |
| `publicId` | `varchar(36)` | No | *None* | UUID v4. |
| `userId` | `bigint(20)` | No | *None* | Owner ID. |
| `categoryId` | `bigint(20)` | No | *None* | Targeted category. |
| `amount` | `decimal(15,2)` | No | *None* | Limit ceiling amount. |
| `period` | `enum('Weekly', 'Monthly', 'Quarterly', 'Yearly')` | Yes | `'Monthly'` | Budget duration cycle. |
| `alertThreshold` | `int(11)` | Yes | `80` | Warning threshold percentage (default 80%). |
| `rollover` | `tinyint(1)` | Yes | `0` | Flags if remaining amounts roll over to next period. |
| `notes` | `text` | Yes | `NULL` | Notes. |
| `isActive` | `tinyint(1)` | Yes | `1` | Active status flag. |
| `createdAt` | `datetime` | No | *None* | Date created. |
| `updatedAt` | `datetime` | No | *None* | Date updated. |

---

### 4.12 Table: `budget_periods`
Maintains records of active budget balances per monthly tracking period.

* **Primary Key:** `id` (`bigint(20)` AUTO_INCREMENT)
* **Unique Keys:** `publicId`, `unique_budget_period` (`userId`, `budgetId`, `month`, `year`)
* **Foreign Keys:**
  - `userId` REFERENCES `users(id)` ON DELETE CASCADE
  - `budgetId` REFERENCES `budgets(id)` ON DELETE CASCADE
* **Indexes:**
  - `idx_periods_user_date` ON (`userId`, `year`, `month`) (B-TREE)

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint(20)` | No | *None (AI)* | Internal identifier. |
| `publicId` | `varchar(36)` | No | *None* | UUID v4. |
| `userId` | `bigint(20)` | No | *None* | Owner ID. |
| `budgetId` | `bigint(20)` | No | *None* | Target budget reference ID. |
| `month` | `int(11)` | No | *None* | Budget period month (1-12). |
| `year` | `int(11)` | No | *None* | Budget period year (e.g. 2026). |
| `allocatedAmount` | `decimal(15,2)` | No | *None* | Base budget limit + rollover additions. |
| `spentAmount` | `decimal(15,2)` | Yes | `0.00` | Sum of expenses in this category during the month. |
| `isAlertSent` | `tinyint(1)` | Yes | `0` | Flags if warning alert was dispatched. |
| `createdAt` | `datetime` | No | *None* | Date created. |
| `updatedAt` | `datetime` | No | *None* | Date updated. |

---

### 4.13 Table: `settings`
Tracks individual user configurations and theme metrics.

* **Primary Key:** `id` (`bigint(20)` AUTO_INCREMENT)
* **Unique Keys:** `publicId`, `userId`
* **Foreign Keys:**
  - `userId` REFERENCES `users(id)` ON DELETE CASCADE
* **Indexes:**
  - `idx_settings_user` ON `userId` (B-TREE)

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint(20)` | No | *None (AI)* | Internal identifier. |
| `publicId` | `varchar(36)` | No | *None* | UUID v4. |
| `userId` | `bigint(20)` | No | *None* | Owner ID. |
| `language` | `varchar(10)` | Yes | `'en'` | Display language (e.g. `'en'`, `'es'`). |
| `currency` | `varchar(10)` | Yes | `'INR'` | Formatting currency (e.g. `'INR'`, `'USD'`). |
| `dateFormat` | `varchar(20)` | Yes | `'DD/MM/YYYY'` | Date visual pattern. |
| `decimalPlaces` | `int(11)` | Yes | `2` | Number of decimal places. |
| `theme` | `varchar(20)` | Yes | `'dark'` | Theme setting (`'dark'`, `'light'`). |
| `accentColor` | `varchar(50)` | Yes | `'lightblue'`| Secondary style colors. |
| `fiscalYear` | `varchar(20)` | Yes | `'APR-MAR'` | Business tax range boundary settings. |
| `createdAt` | `datetime` | No | `current_timestamp()`| Date created. |
| `updatedAt` | `datetime` | No | `current_timestamp() ON UPDATE...`| Date updated. |

---

### 4.14 Table: `manual_payments`
Tracks manual payment verification receipts submitted by basic tier users for upgrading to Pro.

* **Primary Key:** `id` (`int(11)` AUTO_INCREMENT)
* **Foreign Keys:**
  - `userId` REFERENCES `users(id)` ON DELETE CASCADE
* **Indexes:**
  - `idx_manual_payments_user` ON `userId` (B-TREE)
  - `idx_manual_payments_status` ON `status` (B-TREE) - For admin filters.

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `int(11)` | No | *None (AI)* | Primary identifier. |
| `userId` | `bigint(20)` | No | *None* | Submitting user ID. |
| `amount` | `decimal(10,2)` | No | *None* | Deposited quantity (e.g. `999.00`). |
| `plan` | `varchar(255)` | No | *None* | Target plan (e.g. `'pro'`). |
| `period` | `varchar(255)` | No | *None* | Duration tier (e.g. `'Yearly'`). |
| `transactionId` | `varchar(255)` | No | *None* | UPI or Bank reference transaction ID. |
| `evidence` | `text` | Yes | `NULL` | S3 URL or path to uploaded screenshot receipt. |
| `status` | `enum('pending', 'approved', 'rejected')` | Yes | `'pending'` | Review status. |
| `rejectionReason`| `text` | Yes | `NULL` | Admin reason notes for rejection. |
| `createdAt` | `timestamp` | No | `current_timestamp()`| Date created. |
| `updatedAt` | `timestamp` | No | `current_timestamp() ON UPDATE...`| Date updated. |

---

### 4.15 Table: `system_settings`
Global system parameters and system-level configuration parameters.

* **Primary Key:** `setting_key` (`varchar(255)`)

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `setting_key` | `varchar(255)` | No | *None* | Lookup key (e.g. `'manualPaymentInfo'`). |
| `setting_value` | `json` | Yes | `NULL` | Configuration values stored as a JSON object. |
| `createdAt` | `timestamp` | No | `current_timestamp()`| Date created. |
| `updatedAt` | `timestamp` | No | `current_timestamp() ON UPDATE...`| Date updated. |

---

### 4.16 Table: `data_exports`
History log of user data download requests.

* **Primary Key:** `id` (`bigint(20)` AUTO_INCREMENT)
* **Foreign Keys:**
  - `userId` REFERENCES `users(id)` ON DELETE CASCADE
* **Indexes:**
  - `idx_exports_user` ON `userId` (B-TREE)

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint(20)` | No | *None (AI)* | Primary identifier. |
| `userId` | `bigint(20)` | No | *None* | Requesting user ID. |
| `source` | `varchar(50)` | No | *None* | Context scope (e.g. `'tax'`, `'ledger'`). |
| `format` | `varchar(10)` | No | *None* | Extension format (`'pdf'`, `'csv'`). |
| `createdAt` | `timestamp` | No | `current_timestamp()`| Date requested. |

---

### 4.17 Table: `system_logs`
Monitors critical application runtime events and diagnostic exceptions.

* **Primary Key:** `id` (`int(11)` AUTO_INCREMENT)
* **Indexes:**
  - `idx_system_logs_level` ON `level` (B-TREE)
  - `idx_system_logs_timestamp` ON `timestamp` (B-TREE)

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `int(11)` | No | *None (AI)* | Primary identifier. |
| `level` | `varchar(20)` | No | *None* | Severity level (`'info'`, `'warn'`, `'error'`). |
| `message` | `text` | No | *None* | Log description details. |
| `meta` | `json` | Yes | `NULL` | Context data objects (e.g. stack trace, API inputs). |
| `timestamp` | `datetime` | Yes | `current_timestamp()`| Log entry timestamp. |

---

### 4.18 Table: `migrations_log`
Tracks SQL database scheme upgrades and execution dates.

* **Primary Key:** `id` (`int(11)` AUTO_INCREMENT)

#### Column Details
| Column Name | Data Type | Nullable | Default Value | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `int(11)` | No | *None (AI)* | Primary identifier. |
| `migration_name` | `varchar(255)` | No | *None* | Baseline migration filename. |
| `applied_at` | `timestamp` | No | `current_timestamp()`| Applied timestamp. |

---

## 5. Schema Entity-Relationship Map (Logical View)

```mermaid
erDiagram
    users ||--o{ accounts : "has"
    users ||--o{ categories : "creates"
    users ||--o{ transactions : "logs"
    users ||--o{ assets : "owns"
    users ||--o{ formal_loans : "owes"
    users ||--o{ budgets : "defines"
    users ||--o{ budget_periods : "tracks"
    users ||--o{ settings : "configures"
    users ||--o{ manual_payments : "submits"
    users ||--o{ parties : "knows"
    users ||--o{ loans : "lends/borrows"
    users ||--o{ recurring_transactions : "schedules"
    users ||--o{ data_exports : "requests"

    accounts ||--o{ transactions : "origin"
    accounts ||--o{ transactions : "destination"
    accounts ||--o{ formal_loans : "funds auto-debit"
    accounts ||--o{ loans : "receives/sends"
    accounts ||--o{ recurring_transactions : "runs from"
    accounts ||--o{ recurring_transactions : "runs to"

    categories ||--o{ categories : "sub-classifies"
    categories ||--o{ transactions : "categorizes"
    categories ||--o{ budgets : "allocates"
    categories ||--o{ recurring_transactions : "groups"

    transactions ||--o| assets : "purchased via"
    transactions ||--o| loans : "records P2P"
    transactions ||--o| loan_schedules : "pays installment"

    formal_loans ||--o{ loan_schedules : "amortizes into"
    parties ||--o{ loans : "involved in"
    parties ||--o{ transactions : "references contact"
    recurring_transactions ||--o{ transactions : "spawns"
```

---

## 6. Permissions & Access Control Matrix

Permissions control access levels based on user roles (`admin`, `user`) and subscription plans (`basic`, `pro`).

| Table Name | Unauthenticated | Standard Basic User (`plan='basic'`) | Standard Pro User (`plan='pro'`) | System Admin (`role='admin'`) |
| :--- | :--- | :--- | :--- | :--- |
| **`users`** | Create (Register) | Read/Write (Self) | Read/Write (Self) | Read/Write (All), Block/Unblock |
| **`accounts`** | Denied | Read/Write (Self) (No CC/Investments) | Read/Write (Self) (Unlimited) | Read-Only (Auditing) |
| **`categories`** | Denied | Read/Write (Self) (Flat list only) | Read/Write (Self) (Nested/Sub) | Read-Only |
| **`transactions`**| Denied | Read/Write (Self) (Manual logs only) | Read/Write (Self) (Auto/API checks) | Read-Only |
| **`assets`** | Denied | Denied | Read/Write (Self) | Read-Only |
| **`formal_loans`** | Denied | Denied | Read/Write (Self) | Read-Only |
| **`loan_schedules`**| Denied | Denied | Read/Write (Self) | Read-Only |
| **`loans`** (P2P) | Denied | Read (Simple owes registry) | Read/Write (Full interest engine) | Read-Only |
| **`parties`** | Denied | Read/Write (Self) | Read/Write (Self) | Read-Only |
| **`recurring_transactions`** | Denied | Denied (No auto-schedulers) | Read/Write (Self) | Read-Only |
| **`budgets`** | Denied | Read/Write (Self) (Flat Caps) | Read/Write (Self) (Rollover/Alerts) | Read-Only |
| **`budget_periods`**| Denied | Read/Write (Self) (Flat Caps) | Read/Write (Self) (Rollover/Alerts) | Read-Only |
| **`settings`** | Denied | Read/Write (Self) | Read/Write (Self) | Read-Only |
| **`manual_payments`**| Denied | Read/Create (Self) | Read/Create (Self) | Read/Write (Verify/Approve/Reject) |
| **`system_settings`**| Denied | Read-Only | Read-Only | Read/Write |
| **`data_exports`**| Denied | Denied | Read/Create (Self) | Read-Only |
| **`system_logs`** | Denied | Denied | Denied | Read/Delete |
| **`migrations_log`**| Denied | Denied | Denied | Read-Only |
