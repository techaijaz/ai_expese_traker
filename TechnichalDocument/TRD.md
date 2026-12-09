# Technical Requirements Document (TRD)
## AIEXPENSER – Smart Finance Dashboard

**Prepared by:** Senior Software Architect  
**Status:** Approved / Technical Blueprint  
**Target Architecture:** Full-Stack Monolithic Backend with Single-Page Application (SPA) Frontend  
**Database Engine:** MySQL / MariaDB Relational Database  

---

## 1. Executive Summary
AIEXPENSER is a unified personal finance management and net-worth tracking platform. It aggregates financial data across liquid bank accounts, cash wallets, investments, physical assets, peer-to-peer (P2P) informal debts, and formal bank loans. 

The application architecture is structured as a robust **monolith** split into:
1. A **Vite-powered React Single Page Application (SPA)** offering a highly responsive, premium glassmorphic dark interface.
2. A **Node.js Express REST API** backend serving stateless JSON endpoints, utilizing a MySQL relational database for transactional integrity, and backing asynchronous workflows with native task schedulers.

This Technical Requirements Document (TRD) outlines the exact technology stack, structural configurations, database schemas, authentication systems, API designs, security requirements, and deployment protocols, ensuring alignment with the Product Requirements Document (PRD).

---

## 2. Technology Stack & Technical Decisions

### 2.1 Frontend Tech Stack

| Technology | Selected Tool / Library | Reason for Selection |
| :--- | :--- | :--- |
| **Core Framework** | React 18 (with Vite 6) | Blazing-fast build times, hot module replacement, and declarative UI component lifecycle. |
| **Routing** | React Router v7 | Seamless client-side routing with nested layouts and page transition boundaries. |
| **State Management** | Redux Toolkit & Redux Persist | Centralized state management for authenticated user sessions, app settings, and cached dashboard states with local storage synchronization. |
| **Styling & UI** | Tailwind CSS & Radix UI (Shadcn/UI Base) | Utility-first responsive styling combined with unstyled, accessible UI primitives to construct a custom premium glassmorphic UI. |
| **Forms & Validation** | React Hook Form & Zod | Uncontrolled inputs for performance optimization integrated with Zod for strict client-side validation schema matching. |
| **Data Fetching** | Axios | Configured with automatic interceptors for JWT token injection and centralized HTTP error handling. |
| **Data Visualizations** | Recharts | Highly performant SVG charts (Area, Pie, Bar) integrated natively with React. |
| **Localization (i18n)** | i18next & react-i18next | Robust multi-language framework supporting language detection and asynchronous namespace loading. |
| **PWA Support** | Vite PWA Plugin | Configures local service workers for assets caching, enabling rapid startup times and basic offline fallback. |

### 2.2 Backend Tech Stack

| Technology | Selected Tool / Library | Reason for Selection |
| :--- | :--- | :--- |
| **Core Runtime** | Node.js (with Express Framework) | Highly performant non-blocking I/O runtime matching JavaScript compatibility across the entire stack. |
| **ES Modules** | Native ES6 `import`/`export` | Modern standard module system matching the frontend paradigm. |
| **Database Driver** | `mysql2` | Promise-based Node.js driver supporting connection pools and prepared statement isolation. |
| **Authentication** | JWT (`jsonwebtoken`) & `bcrypt` | Stateless session verification using sign-encrypted tokens combined with bcrypt (salt factor 10) for password security. |
| **Request Validation** | Joi | Declarative schema validation as middleware prior to controller execution, ensuring data type and constraint conformance. |
| **Task Scheduling** | `node-cron` | Lightweight in-app scheduler executing background logic for recurring transactions and status changes without external queue overhead. |
| **Logging System** | Winston & Daily Rotate File | Structured JSON logging with logs partition by severity and automated daily log file rotation. |
| **Email Service** | Nodemailer & Resend | Dual integration for transactional mail delivery (registration verification, password resets). |
| **Export Engines** | PDFKit & built-in CSV helper (`util/toCsv.js`) | Server-side document rendering for PDF audits and CSV tax logs generation. |
| **API Documentation** | Swagger JSDoc & Swagger UI Express | Auto-generated OpenAPI v3 documentation using inline JSDoc code comments. |

---

## 3. Database Schema Design (MySQL)

To ensure high performance and strict relational consistency, AIEXPENSER employs a MySQL schema enforcing strict datatype bounds. For portability and absolute compatibility across database environments, boolean states are represented as `tinyint(1)` (values `0` or `1`). Enumeration keys are stored as native relational SQL `enum` fields.

To prevent database enumeration security vulnerabilities, all external APIs reference records using a `publicId` (UUID v4). Internal primary keys (`id`) are sequential `bigint(20)` fields optimized for foreign key constraints and index lookups.

### 3.1 Schema Relationship Map

```mermaid
erDiagram
    users ||--o{ accounts : owns
    users ||--o{ assets : tracks
    users ||--o{ categories : manages
    users ||--o{ budgets : configures
    users ||--o{ parties : registers
    users ||--o{ transactions : records
    users ||--o{ formal_loans : owes
    users ||--o{ recurring_transactions : schedules
    users ||--o{ manual_payments : submits
    users ||--o{ settings : configures

    accounts ||--o{ transactions : "source account"
    accounts ||--o{ transactions : "target account"
    accounts ||--o{ formal_loans : "associated account"
    
    categories ||--o{ categories : "parent category"
    categories ||--o{ transactions : categorizes
    categories ||--o{ budgets : targets
    categories ||--o{ recurring_transactions : categorizes

    parties ||--o{ loans : counterparty
    parties ||--o{ transactions : references

    transactions ||--o| loans : "links to P2P loan"
    transactions ||--o| assets : "links to Asset purchase"

    formal_loans ||--o{ loan_schedules : amortizes
    loan_schedules ||--o| transactions : "payment link"
```

### 3.2 Key Database Tables

#### Table: `users`
Stores user profile, credentials, and onboarding states.
*   `id`: `bigint(20)` [PK, Auto Increment]
*   `publicId`: `varchar(36)` [Unique, Not Null]
*   `email`: `varchar(255)` [Unique, Not Null]
*   `password`: `varchar(255)` [Not Null] - Bcrypt hash
*   `firstName`: `varchar(100)` [Nullable]
*   `lastName`: `varchar(100)` [Nullable]
*   `role`: `enum('user', 'admin')` [Default: 'user']
*   `plan`: `enum('basic', 'pro')` [Default: 'basic']
*   `status`: `enum('pending', 'active', 'blocked')` [Default: 'pending']
*   `isEmailVerified`: `tinyint(1)` [Default: 0]
*   `verificationToken`: `varchar(255)` [Nullable]
*   `resetPasswordToken`: `varchar(255)` [Nullable]
*   `onboardingDone`: `tinyint(1)` [Default: 0]
*   `setBasicDetails`: `tinyint(1)` [Default: 0]
*   `createdAt`: `datetime` [Not Null]
*   `updatedAt`: `datetime` [Not Null]

#### Table: `accounts`
Tracks cash balances, bank accounts, and credit card limits.
*   `id`: `bigint(20)` [PK, Auto Increment]
*   `publicId`: `varchar(36)` [Unique, Not Null]
*   `userId`: `bigint(20)` [FK -> users.id, Cascade Delete]
*   `name`: `varchar(255)` [Not Null]
*   `type`: `enum('BANK', 'CASH', 'CREDIT_CARD', 'INVESTMENT', 'WALLET')` [Not Null]
*   `balance`: `decimal(15,2)` [Default: 0.00] - Signed amount
*   `creditLimit`: `decimal(15,2)` [Default: 0.00] - Absolute card limit
*   `statementDay`: `int(11)` [Nullable] - Day of statement generation (1-31)
*   `dueDay`: `int(11)` [Nullable] - Credit card due date (1-31)
*   `currency`: `varchar(10)` [Default: 'INR']
*   `icon`: `varchar(255)` [Nullable] - Lucide icon name
*   `isActive`: `tinyint(1)` [Default: 1]
*   `isDefault`: `tinyint(1)` [Default: 0]
*   `isDeleted`: `tinyint(1)` [Default: 0] - Soft delete flag
*   `investedAmount`: `decimal(15,2)` [Default: 0.00] - For investments
*   `currentAmount`: `decimal(15,2)` [Default: 0.00] - For investments
*   `creditCardType`: `varchar(50)` [Nullable]
*   `createdAt`: `datetime` [Not Null]
*   `updatedAt`: `datetime` [Not Null]

#### Table: `categories`
Hierarchical category tree for transactions and budgeting.
*   `id`: `bigint(20)` [PK, Auto Increment]
*   `publicId`: `varchar(36)` [Unique, Not Null]
*   `userId`: `bigint(20)` [FK -> users.id, Cascade Delete]
*   `name`: `varchar(255)` [Not Null]
*   `type`: `enum('income', 'expense')` [Not Null]
*   `icon`: `varchar(255)` [Nullable]
*   `parentId`: `bigint(20)` [FK -> categories.id, Nullable, Set Null] - Support for nesting
*   `isDeleted`: `tinyint(1)` [Default: 0]
*   `createdAt`: `datetime` [Not Null]
*   `updatedAt`: `datetime` [Not Null]

#### Table: `transactions`
Double-entry transaction ledger snapshotting account states.
*   `id`: `bigint(20)` [PK, Auto Increment]
*   `publicId`: `varchar(36)` [Unique, Not Null]
*   `userId`: `bigint(20)` [FK -> users.id, Cascade Delete]
*   `accountId`: `bigint(20)` [FK -> accounts.id, Cascade Delete]
*   `targetAccountId`: `bigint(20)` [FK -> accounts.id, Nullable, Set Null] - For inter-account transfers
*   `categoryId`: `bigint(20)` [FK -> categories.id, Nullable, Set Null]
*   `partyId`: `bigint(20)` [FK -> parties.id, Nullable, Set Null] - Links to P2P transactions
*   `amount`: `decimal(15,2)` [Not Null] - Absolute decimal value
*   `type`: `enum('income', 'expense', 'transfer', 'debt', 'repayment')` [Not Null]
*   `debtType`: `enum('LENT', 'BORROWED', 'REPAY_IN', 'REPAY_OUT')` [Nullable]
*   `title`: `varchar(255)` [Not Null]
*   `date`: `datetime` [Not Null]
*   `notes`: `text` [Nullable]
*   `tags`: `varchar(500)` [Nullable] - Comma-separated tag elements
*   `balanceSnapshot`: `decimal(15,2)` [Nullable] - Post-transaction source account balance
*   `targetBalanceSnapshot`: `decimal(15,2)` [Nullable] - Post-transaction target account balance
*   `isDeleted`: `tinyint(1)` [Default: 0]
*   `createdAt`: `datetime` [Not Null]
*   `updatedAt`: `datetime` [Not Null]

#### Table: `assets`
Physical holdings (Gold, Land, Vehicles) evaluated alongside net worth.
*   `id`: `bigint(20)` [PK, Auto Increment]
*   `publicId`: `varchar(36)` [Unique, Not Null]
*   `userId`: `bigint(20)` [FK -> users.id, Cascade Delete]
*   `name`: `varchar(255)` [Not Null]
*   `description`: `varchar(500)` [Nullable]
*   `type`: `enum('GOLD', 'SILVER', 'VEHICLE', 'REAL_ESTATE', 'OTHER')` [Not Null]
*   `initialValue`: `decimal(15,2)` [Not Null]
*   `currentValue`: `decimal(15,2)` [Not Null]
*   `acquiredAt`: `datetime` [Not Null]
*   `transactionId`: `bigint(20)` [FK -> transactions.id, Nullable, Set Null] - Generated purchase expense link
*   `isDeleted`: `tinyint(1)` [Default: 0]
*   `createdAt`: `datetime` [Not Null]
*   `updatedAt`: `datetime` [Not Null]

#### Table: `formal_loans`
Tracks formal bank loans with auto-calculated EMI schedules.
*   `id`: `bigint(20)` [PK, Auto Increment]
*   `publicId`: `varchar(36)` [Unique, Not Null]
*   `userId`: `bigint(20)` [FK -> users.id, Cascade Delete]
*   `associatedAccountId`: `bigint(20)` [FK -> accounts.id, Nullable, Set Null] - Default account to auto-debit
*   `bankName`: `varchar(255)` [Not Null]
*   `loanType`: `varchar(100)` [Not Null] - e.g. "HOME_LOAN", "CAR_LOAN"
*   `principal`: `decimal(15,2)` [Not Null]
*   `outstandingBalance`: `decimal(15,2)` [Not Null]
*   `interestRate`: `decimal(5,2)` [Not Null] - Annual interest rate (e.g. 8.50)
*   `tenureMonths`: `int(11)` [Not Null]
*   `emiAmount`: `decimal(15,2)` [Not Null]
*   `totalRepayment`: `decimal(15,2)` [Not Null]
*   `totalInterest`: `decimal(15,2)` [Not Null]
*   `startDate`: `datetime` [Not Null]
*   `status`: `enum('ACTIVE', 'PAID', 'DEFAULTED')` [Default: 'ACTIVE']
*   `isDeleted`: `tinyint(1)` [Default: 0]
*   `createdAt`: `datetime` [Not Null]
*   `updatedAt`: `datetime` [Not Null]

#### Table: `loan_schedules`
Detailed amortization table for each formal loan installment.
*   `id`: `bigint(20)` [PK, Auto Increment]
*   `publicId`: `varchar(36)` [Unique, Not Null]
*   `loanId`: `bigint(20)` [FK -> formal_loans.id, Cascade Delete]
*   `userId`: `bigint(20)` [FK -> users.id, Cascade Delete]
*   `installmentNo`: `int(11)` [Not Null]
*   `dueDate`: `datetime` [Not Null]
*   `emiAmount`: `decimal(15,2)` [Not Null]
*   `principalComponent`: `decimal(15,2)` [Not Null]
*   `interestComponent`: `decimal(15,2)` [Not Null]
*   `remainingBalance`: `decimal(15,2)` [Not Null]
*   `status`: `enum('PENDING', 'PAID', 'OVERDUE')` [Default: 'PENDING']
*   `paidDate`: `datetime` [Nullable]
*   `transactionId`: `bigint(20)` [FK -> transactions.id, Nullable, Set Null] - Repayment ledger transaction link
*   `createdAt`: `datetime` [Not Null]
*   `updatedAt`: `datetime` [Not Null]

#### Table: `budgets`
Enforces budget ceilings and triggers threshold warning alerts.
*   `id`: `bigint(20)` [PK, Auto Increment]
*   `publicId`: `varchar(36)` [Unique, Not Null]
*   `userId`: `bigint(20)` [FK -> users.id, Cascade Delete]
*   `categoryId`: `bigint(20)` [FK -> categories.id, Cascade Delete]
*   `limitAmount`: `decimal(15,2)` [Not Null]
*   `warningThreshold`: `decimal(5,2)` [Default: 80.00] - Percentage threshold (e.g., 80.00%)
*   `rolloverEnabled`: `tinyint(1)` [Default: 0] - Transfers unused budget buffer to the next period
*   `isDeleted`: `tinyint(1)` [Default: 0]
*   `createdAt`: `datetime` [Not Null]
*   `updatedAt`: `datetime` [Not Null]

#### Table: `budget_periods`
Evaluates progress metrics for active budgets per monthly epoch.
*   `id`: `bigint(20)` [PK, Auto Increment]
*   `publicId`: `varchar(36)` [Unique, Not Null]
*   `budgetId`: `bigint(20)` [FK -> budgets.id, Cascade Delete]
*   `userId`: `bigint(20)` [FK -> users.id, Cascade Delete]
*   `startDate`: `date` [Not Null]
*   `endDate`: `date` [Not Null]
*   `spentAmount`: `decimal(15,2)` [Default: 0.00]
*   `rolledOverAmount`: `decimal(15,2)` [Default: 0.00]
*   `warningTriggered`: `tinyint(1)` [Default: 0]
*   `createdAt`: `datetime` [Not Null]
*   `updatedAt`: `datetime` [Not Null]

---

## 4. Authentication & Session Management

AIEXPENSER applies a secure hybrid authentication design combining password-based credentials with Google OAuth2.0 federation.

```
Credential Registry Flow:
User Signup -> Email & Password -> Argon2/Bcrypt hash -> Verification Email sent
User Verification -> Clicks unique activation token link -> User marked ACTIVE

Authentication Process:
1. Client POSTs credentials OR Google OAuth Token to Server
2. Server validates user state (must not be PENDING or BLOCKED)
3. Server generates JWT Token signed with:
   - Secret key (stored in Environment Variables)
   - Expiration time (typically 24 hours)
   - Payload: { id, publicId, email, role, plan }
4. JWT is sent to client in:
   - "Set-Cookie" Header: HttpOnly, Secure, SameSite=Lax, Path=/
   - Response Payload: User JSON object
```

### Security Measures:
*   **XSS Protection:** Access token is locked in an `HttpOnly` cookie, rendering it inaccessible to frontend JavaScript.
*   **CSRF Mitigation:** SameSite set to `Lax` prevents CSRF attacks during cross-origin requests. An additional `Authorization: Bearer <token>` fallback mechanism is validated for API clients.

---

## 5. API Endpoint Architecture

All endpoints reside under the `/api` prefix and require rate-limiting. Unauthorized calls are blocked by a `Bearer` token check or HTTP Cookie parsing.

### 5.1 Authentication & User Profiles (`/api/users`)
*   `POST /users/register`: Register email/password. Returns User profile.
*   `POST /users/login`: Verify credentials. Sets HttpOnly JWT cookie.
*   `POST /users/google-login`: Verifies Google OAuth token. Sets JWT cookie.
*   `POST /users/logout`: Clears cookie session.
*   `POST /users/verify-email`: Verifies token from activation link.
*   `POST /users/forgot-password`: Issues reset token email.
*   `POST /users/reset-password`: Validates reset token and sets new password.
*   `GET /self`: Returns profile data matching current session.
*   `GET /health`: Middleware-authenticated API status check.

### 5.2 Accounts & Assets (`/api/accounts`, `/api/assets`)
*   `GET /accounts`: List user accounts (with default balance calculations).
*   `POST /accounts`: Create new account (`BANK`, `CASH`, `CREDIT_CARD`, `WALLET`, `INVESTMENT`).
*   `PUT /accounts/:publicId`: Modify account settings (limits, default flags).
*   `DELETE /accounts/:publicId`: Soft deletes account.
*   `GET /assets`: Retrieve physical assets registry.
*   `POST /assets`: Add physical assets (generates an associated expense transaction).
*   `PUT /assets/:publicId`: Update asset current valuations.
*   `DELETE /assets/:publicId`: Soft deletes asset record and associated transaction.

### 5.3 Transactions & Ledgers (`/api/transactions`)
*   `GET /transactions`: Paginated search with filter criteria (accountId, categoryId, dates, tags).
*   `POST /transactions`: Atomic transaction log. Increments or decrements balances.
*   `PUT /transactions/:publicId`: Adjusts values. Automatically recalculates transaction history.
*   `DELETE /transactions/:publicId`: Reverses transaction amount impacts and soft deletes record.

### 5.4 P2P Debts (`/api/parties`, `/api/loans`)
*   `GET /parties`: Get counterparties list.
*   `POST /parties`: Register counterparty details (type: `FRIEND`, `FAMILY`, `VENDOR`, `CLIENT`).
*   `GET /loans`: Lists private P2P transactions.
*   `POST /loans/settle/:publicId`: Settle outstanding balances. Generates double-entry ledger transactions (`REPAYMENT_IN` / `REPAYMENT_OUT`).

### 5.5 Formal Loans & EMIs (`/api/formal-loans`)
*   `GET /formal-loans`: Fetch all active loans.
*   `POST /formal-loans`: Add loan. Autogenerates full `loan_schedules` records.
*   `GET /formal-loans/:publicId`: Detailed status, bank info, and remaining amortization lines.
*   `POST /formal-loans/pay-emi`: Mark installment as PAID. Decrements cash account and outstanding loan principal.
*   `POST /formal-loans/prepay`: Prepay principal. Re-amortizes the remaining installments, reducing tenure or monthly requirements.
*   `POST /formal-loans/simulate-prepayment`: Simulates prepayment without updating database. Returns tenure/interest savings.

### 5.6 Budgets (`/api/budgets`)
*   `GET /budgets`: Current limits, warnings, and period spend progress.
*   `POST /budgets`: Add category ceiling.
*   `PUT /budgets/:publicId`: Edit limits or rollover status.

### 5.7 Reports & Data Export (`/api/reports`)
*   `GET /reports/summary`: Income vs Expense summaries for targeted periods.
*   `GET /reports/category`: Spent aggregate breakdown per category.
*   `GET /reports/export`: Triggers server-side export. Supported parameters: `format=pdf` (rendered via PDFKit), `format=csv` (csv spreadsheets), `format=backup` (Zip containing database JSON dump).

### 5.8 Admin Portal (`/api/admin`)
*   `GET /admin/stats`: Get dashboard indicators (total users, payments verified, volume).
*   `GET /admin/users`: Paginated search of user records.
*   `PUT /admin/users/:userId/role`: Change user access roles (`user` vs `admin`).
*   `PUT /admin/users/:userId/block`: Block or reactivate user access.
*   `GET /admin/payments`: Fetch user subscription receipts waiting verification.
*   `POST /admin/payments/verify`: Confirm payment. Transitions user plan state (`pro` tier upgrade, expires timestamp).

---

## 6. AI Architect Engine & Calculations
The **AI Architect Engine** serves as a core analytical dashboard. It operates as a diagnostic system of finance architecture.

### 6.1 Diagnostic Ratios & Algorithms
The engine evaluates real-time telemetry from user ledgers to generate a **Health Score (0-100)**:

1.  **Leverage Ratio ($L_R$):**
    $$L_R = \frac{\text{Total Liabilities}}{\text{Total Assets}}$$
    *   *Calculation:* Derived from `totalAssets` and `totalLiabilities` (formal loans + CC debts + private loans).
    *   *Audit:* $L_R < 0.20$ is optimal (Bonus +10 pts). $L_R > 0.40$ indicates capital stress (Penalty -30 pts).
2.  **Liquidity Coverage ($L_C$):**
    $$L_C = \frac{\text{Liquid Assets}}{\text{Total Liabilities}}$$
    *   *Calculation:* Ratio of liquid funds (balances in Cash, Bank, and Wallets) against current outstanding debts.
    *   *Audit:* $L_C \ge 100\%$ indicates total security. $L_C < 50\%$ triggers capital erosion alerts.
3.  **Interest Efficiency Audit (Capital Erosion):**
    *   Identifies structural drag caused by high-interest liabilities.
    *   *Flag:* Presence of Credit Card balances (36%-42% APR) triggers a strict -15 point penalty on the Health Score. 
    *   *Recommendation Logic:* If liquid assets yield $4\%$ (Fixed Deposits) while credit card debt costs $42\%$, the system advises: *"Your interest efficiency is compromised. Liquidate CC debt immediately using your cash assets to recover X points."*
4.  **Growth Projection Engine (Q4 Forecast):**
    *   *Algorithm:* Evaluates net worth history over the trailing three months ($H_1, H_2, H_3$). Calculates the average monthly velocity ($V_m$) and projects the Q4 estimated Net Worth ($NW_{\text{forecast}}$) using:
        $$V_m = \frac{H_{\text{current}} - H_{\text{prev}}}{2}$$
        $$NW_{\text{forecast}} = H_{\text{current}} + (V_m \times 6)$$

### 6.2 AI Development Road Map (LLM Integration)
While current metrics are calculated programmatically on aggregated relational data, production scaling will integrate LLMs (e.g., **Google Gemini API**):

*   **Endpoint:** `POST /api/ai/audit`
*   **Implementation:** Express server constructs a prompt combining user budget compliance logs, transaction summaries, and interest profiles. This prompt is dispatched to Gemini (`gemini-2.5-pro` or `gemini-1.5-flash`) via the `@google/generative-ai` SDK.
*   **Result:** The user receives a conversational advisory audit highlighting tax savings, optimization vectors, and dynamic savings actions based on historical patterns.

---

## 7. Cloud, Infrastructure & Deployment Setup

AIEXPENSER is designed for cloud-native deployment using Docker virtualization and modern process control managers.

```
Infrastructure Layout:
Client Requests -> DNS -> Nginx HTTPS (SSL/TLS) -> Reverse Proxy -> PM2 Node Monolith Node Process -> MySQL Connection Pool -> MySQL DB
```

### 7.1 Process Management & Clustering
The production backend process is managed via **PM2** (`ecosystem.config.js`). It manages cluster clustering configurations:
*   Executes in `cluster` mode to balance workloads across available CPU cores.
*   Configures automatic process restart thresholds on memory exhaustion (limit: `500M`).
*   Configures environment variable routing for multi-stage deployments.

### 7.2 Containerization & Docker Setup
Docker configurations split environments into:
*   `Dockerfile`: Multi-stage build compilation for backend/frontend separation.
*   `docker-compose.yml`: Local orchestrator setting up:
    *   Node application container.
    *   MySQL 8 Database container with health checks.
    *   Nginx reverse-proxy container.

### 7.3 Nginx Reverse Proxy
Nginx serves two functions:
1.  Serves the frontend static bundle directory (`/frontend/dist`) with Gzip compression enabled.
2.  Acts as an SSL termination proxy, routing `/api` traffic to the upstream Node servers cluster on port `5000`.

---

## 8. Security & Performance Requirements

### 8.1 Security Architecture
*   **SQL Injection Prevention:** Enforced via `mysql2` parameterized queries and Joi request filters.
*   **Rate Limiting:** Guarded by `rate-limiter-flexible` middleware. Max request threshold set to 100 requests per 15 minutes per IP address (custom-tailored threshold for `/api/users/login`).
*   **Security Headers:** `Helmet` integration forces strict transport security rules (HSTS), frame options, and X-Content-Type restrictions.
*   **CORS Policies:** Configured origin locks prevent script executions from non-white-listed domains.
*   **Encryption at Rest & in Transit:** Database passwords hashed with bcrypt. Network data transfer secured by HTTPS (TLS 1.3). Sensitive connection credentials stored in environment variables, never hardcoded.

### 8.2 Performance Targets
*   **Database Pool Size:** Thread pool set to a minimum of 10, scaling to 50 concurrent active connections.
*   **Indexing Strategy:** High-priority SQL indices configured on:
    *   `users.email`
    *   `transactions.userId`, `transactions.accountId`, `transactions.categoryId`, `transactions.date`
    *   `loan_schedules.loanId`, `loan_schedules.dueDate`
*   **Bundles Optimization:** Vite chunks frontend bundle splitting (vendor files separated from reactive features), compression, and progressive caching.

---

## 9. Third-Party Integrations

1.  **Google Identity Services:** Client-side credentials collection routed to Google OAuth token exchanges.
2.  **Transactional Mail Gateways:** Integrates Nodemailer/Resend API routes for verification flows.
3.  **Storage Buckets:** local/Multer fallback configured with hooks for Amazon S3 / Google Cloud Storage uploads for payment confirmation receipts and invoices.
4.  **Exports Engines:**
    *   `pdfkit`: Compiled server-side to print tax records.
    *   `util/toCsv.js`: Generates structured ledger audits (replaced `json2csv`).

---

## 10. Technical Decisions & Architectural Rationale

1.  **Monolithic Structure over Microservices:** Since the application targets personal financial management, consistency between balances, transaction ledgers, and budget caps must be absolutely synchronous. A monolithic layout allows MySQL ACID transactions to roll back updates if any part of the double-entry updates fail (e.g. failing to update budget progress cancels transaction inserts).
2.  **Relational Database (MySQL) over Document Store (MongoDB):** Financial applications require relational consistency. A double-entry ledger requires absolute assurance that an account transfer debit matches the recipient credit. Enforcing foreign key constraints, unique column indexing, and transaction pools makes relational storage mandatory.
3.  **Strict Boolean integers (0/1):** MySQL compatibility with Node JS sometimes suffers from driver type-casting variances. Explicitly storing boolean flags as `tinyint(1)` prevents serialization anomalies.
4.  **UUID publicIds vs. Sequential Integer Primary Keys:** Exposing auto-increment database IDs (like `/accounts/12`) invites URI enumeration and resource scrapping. By using UUID v4 public keys for client routing, database keys are kept secure while keeping indexing speeds optimal using internal sequential bigints.
5.  **Programmatic Health Analytics over LLM-Only calculations:** A financial scorecard requires exact math. Programmatic calculations on asset metrics guarantee speed, safety, and exact numbers. Real-time LLM integration is reserved for contextual advisory commentary (budget suggestions) rather than core arithmetic calculation.
