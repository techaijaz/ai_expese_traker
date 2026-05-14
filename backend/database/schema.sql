SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    publicId VARCHAR(36) NOT NULL UNIQUE,
    firstName VARCHAR(255),
    lastName VARCHAR(255),
    email VARCHAR(255) NOT NULL UNIQUE,
    phoneNumber VARCHAR(20),
    password VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'user',
    plan VARCHAR(50) DEFAULT 'basic',
    preferences JSON,
    onboardingDone BOOLEAN DEFAULT FALSE,
    setBasicDetails BOOLEAN DEFAULT FALSE,
    isAccountConfirmed BOOLEAN DEFAULT FALSE,
    accountConfirmationToken VARCHAR(255),
    accountConfirmationCode VARCHAR(255),
    passwordResetToken VARCHAR(255),
    passwordResetExpiry BIGINT,
    refreshToken VARCHAR(255),
    consent BOOLEAN DEFAULT FALSE,
    lastLoginAt DATETIME,
    trialStart DATETIME,
    trialEnd DATETIME,
    isTrialUsed BOOLEAN DEFAULT FALSE,
    googleId VARCHAR(255),
    avatar VARCHAR(255),
    hasPassword BOOLEAN DEFAULT TRUE,
    createdAt DATETIME NOT NULL,
    updatedAt DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    publicId VARCHAR(36) NOT NULL UNIQUE,
    userId BIGINT NOT NULL,
    name VARCHAR(255) NOT NULL,
    type ENUM('EXPENSE', 'INCOME', 'TRANSFER') NOT NULL,
    icon VARCHAR(255),
    isDeleted BOOLEAN DEFAULT FALSE,
    createdAt DATETIME NOT NULL,
    updatedAt DATETIME NOT NULL,
    parentId BIGINT,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (parentId) REFERENCES categories(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS accounts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    publicId VARCHAR(36) NOT NULL UNIQUE,
    userId BIGINT NOT NULL,
    name VARCHAR(255) NOT NULL,
    type ENUM('BANK', 'CASH', 'CREDIT_CARD', 'INVESTMENT', 'WALLET') NOT NULL,
    isCash BOOLEAN DEFAULT FALSE,
    accountNumber VARCHAR(255) DEFAULT '',
    balance DECIMAL(15, 2) DEFAULT 0.00,
    creditLimit DECIMAL(15, 2) DEFAULT 0.00,
    investedAmount DECIMAL(15, 2) DEFAULT 0.00,
    currentAmount DECIMAL(15, 2) DEFAULT 0.00,
    statementDay INT DEFAULT NULL,
    dueDay INT DEFAULT NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    isActive BOOLEAN DEFAULT TRUE,
    isDefault BOOLEAN DEFAULT FALSE,
    isDeleted BOOLEAN DEFAULT FALSE,
    icon VARCHAR(255),
    lastSyncAt DATETIME,
    createdAt DATETIME NOT NULL,
    updatedAt DATETIME NOT NULL,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS parties (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    publicId VARCHAR(36) NOT NULL UNIQUE,
    userId BIGINT NOT NULL,
    name VARCHAR(255) NOT NULL,
    relation VARCHAR(255),
    netDebt DECIMAL(15, 2) DEFAULT 0.00,
    phone VARCHAR(20),
    email VARCHAR(255),
    isDeleted BOOLEAN DEFAULT FALSE,
    createdAt DATETIME NOT NULL,
    updatedAt DATETIME NOT NULL,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS transactions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    publicId VARCHAR(36) NOT NULL UNIQUE,
    userId BIGINT NOT NULL,
    accountId BIGINT NOT NULL,
    targetAccountId BIGINT,
    categoryId BIGINT,
    partyId BIGINT,
    type ENUM('expense', 'income', 'transfer', 'debt', 'repayment') NOT NULL,
    amount DECIMAL(15, 2) NOT NULL,
    title VARCHAR(255) NOT NULL,
    date DATETIME NOT NULL,
    balanceSnapshot DECIMAL(15, 2),
    targetBalanceSnapshot DECIMAL(15, 2),
    notes TEXT,
    tags JSON,
    billUrl VARCHAR(255),
    pendingStatus BOOLEAN DEFAULT FALSE,
    debtType VARCHAR(50),
    dueDate DATETIME,
    interestRate DECIMAL(5, 2) DEFAULT 0.00,
    recurringId BIGINT,
    isDeleted BOOLEAN DEFAULT FALSE,
    createdAt DATETIME NOT NULL,
    updatedAt DATETIME NOT NULL,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (accountId) REFERENCES accounts(id) ON DELETE CASCADE,
    FOREIGN KEY (targetAccountId) REFERENCES accounts(id) ON DELETE SET NULL,
    FOREIGN KEY (categoryId) REFERENCES categories(id) ON DELETE SET NULL,
    FOREIGN KEY (partyId) REFERENCES parties(id) ON DELETE SET NULL,
    FOREIGN KEY (recurringId) REFERENCES recurring_transactions(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS loans (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    publicId VARCHAR(36) NOT NULL UNIQUE,
    userId BIGINT NOT NULL,
    partyId BIGINT,
    accountId BIGINT,
    transactionId BIGINT,
    amount DECIMAL(15, 2) NOT NULL,
    type ENUM('LENT', 'BORROWED') NOT NULL,
    status ENUM('PENDING', 'PAID') DEFAULT 'PENDING',
    date DATETIME NOT NULL,
    dueDate DATETIME,
    interestRate DECIMAL(5, 2) DEFAULT 0.00,
    isDeleted BOOLEAN DEFAULT FALSE,
    createdAt DATETIME NOT NULL,
    updatedAt DATETIME NOT NULL,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (partyId) REFERENCES parties(id) ON DELETE SET NULL,
    FOREIGN KEY (accountId) REFERENCES accounts(id) ON DELETE SET NULL,
    FOREIGN KEY (transactionId) REFERENCES transactions(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS budgets (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    publicId VARCHAR(36) NOT NULL UNIQUE,
    userId BIGINT NOT NULL,
    categoryId BIGINT NOT NULL,
    amount DECIMAL(15, 2) NOT NULL,
    period ENUM('Weekly', 'Monthly', 'Quarterly', 'Yearly') DEFAULT 'Monthly',
    alertThreshold INT DEFAULT 80,
    rollover BOOLEAN DEFAULT FALSE,
    notes TEXT,
    isActive BOOLEAN DEFAULT TRUE,
    createdAt DATETIME NOT NULL,
    updatedAt DATETIME NOT NULL,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (categoryId) REFERENCES categories(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS budget_periods (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    publicId VARCHAR(36) NOT NULL UNIQUE,
    userId BIGINT NOT NULL,
    budgetId BIGINT NOT NULL,
    month INT NOT NULL,
    year INT NOT NULL,
    allocatedAmount DECIMAL(15, 2) NOT NULL,
    spentAmount DECIMAL(15, 2) DEFAULT 0.00,
    isAlertSent BOOLEAN DEFAULT FALSE,
    createdAt DATETIME NOT NULL,
    updatedAt DATETIME NOT NULL,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (budgetId) REFERENCES budgets(id) ON DELETE CASCADE,
    UNIQUE KEY unique_budget_period (userId, budgetId, month, year)
);

CREATE TABLE IF NOT EXISTS recurring_transactions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    publicId VARCHAR(36) NOT NULL UNIQUE,
    userId BIGINT NOT NULL,
    title VARCHAR(100) NOT NULL,
    amount DECIMAL(15, 2) NOT NULL,
    type ENUM('INCOME', 'EXPENSE', 'TRANSFER') NOT NULL,
    frequency ENUM('DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY') NOT NULL,
    startDate DATETIME NOT NULL,
    nextDueDate DATETIME NOT NULL,
    categoryId BIGINT,
    accountId BIGINT NOT NULL,
    toAccountId BIGINT,
    status ENUM('ACTIVE', 'PAUSED') DEFAULT 'ACTIVE',
    entryType ENUM('auto', 'manual') DEFAULT 'auto',
    notes VARCHAR(250),
    lastProcessedAt DATETIME,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (accountId) REFERENCES accounts(id) ON DELETE CASCADE,
    FOREIGN KEY (categoryId) REFERENCES categories(id) ON DELETE SET NULL,
    FOREIGN KEY (toAccountId) REFERENCES accounts(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS assets (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    publicId VARCHAR(36) NOT NULL UNIQUE,
    userId BIGINT NOT NULL,
    name VARCHAR(255) NOT NULL,
    type ENUM('GOLD', 'SILVER', 'VEHICLE', 'REAL_ESTATE', 'OTHER') NOT NULL,
    currentValue DECIMAL(15, 2) NOT NULL,
    initialValue DECIMAL(15, 2) DEFAULT 0.00,
    acquiredAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    description TEXT,
    isDeleted BOOLEAN DEFAULT FALSE,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS settings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    publicId VARCHAR(36) NOT NULL UNIQUE,
    userId BIGINT NOT NULL UNIQUE,
    language VARCHAR(10) DEFAULT 'en',
    currency VARCHAR(10) DEFAULT 'INR',
    dateFormat VARCHAR(20) DEFAULT 'DD/MM/YYYY',
    decimalPlaces INT DEFAULT 2,
    theme VARCHAR(20) DEFAULT 'dark',
    accentColor VARCHAR(50) DEFAULT 'lightblue',
    fiscalYear VARCHAR(20) DEFAULT 'APR-MAR',
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS formal_loans (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    publicId VARCHAR(36) NOT NULL UNIQUE,
    userId BIGINT NOT NULL,
    bankName VARCHAR(255) NOT NULL,
    loanType ENUM('HOME', 'CAR', 'PERSONAL', 'EDUCATION', 'BUSINESS', 'OTHER') DEFAULT 'PERSONAL',
    principal DECIMAL(15, 2) NOT NULL,
    interestRate DECIMAL(5, 2) NOT NULL,
    tenureMonths INT NOT NULL,
    startDate DATE NOT NULL,
    emiAmount DECIMAL(15, 2) NOT NULL,
    totalRepayment DECIMAL(15, 2),
    totalInterest DECIMAL(15, 2),
    outstandingBalance DECIMAL(15, 2),
    associatedAccountId BIGINT,
    status ENUM('ACTIVE', 'CLOSED') DEFAULT 'ACTIVE',
    isDeleted BOOLEAN DEFAULT FALSE,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (associatedAccountId) REFERENCES accounts(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS loan_schedules (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    publicId VARCHAR(36) NOT NULL UNIQUE,
    userId BIGINT NOT NULL,
    loanId BIGINT NOT NULL,
    installmentNo INT NOT NULL,
    dueDate DATE NOT NULL,
    emiAmount DECIMAL(15, 2) NOT NULL,
    principalComponent DECIMAL(15, 2) NOT NULL,
    interestComponent DECIMAL(15, 2) NOT NULL,
    remainingBalance DECIMAL(15, 2) NOT NULL,
    status ENUM('PENDING', 'PAID') DEFAULT 'PENDING',
    paidAt DATETIME,
    transactionId BIGINT,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (loanId) REFERENCES formal_loans(id) ON DELETE CASCADE,
    FOREIGN KEY (transactionId) REFERENCES transactions(id) ON DELETE SET NULL
);

SET FOREIGN_KEY_CHECKS = 1;
