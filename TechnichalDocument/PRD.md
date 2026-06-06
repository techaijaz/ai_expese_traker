# Product Requirements Document (PRD)
## AIEXPENSER – Smart Finance Dashboard

### 1. App Name
**AIEXPENSER** (Display title: *AIEXPENSER – Smart Finance Dashboard*)

---

### 2. One-line App Idea
A unified personal finance and net-worth tracking platform that aggregates bank accounts, credit cards, assets, P2P debts, and bank loans with automated EMI scheduling, budget enforcement, and a simulated AI-driven portfolio audit engine.

---

### 3. Target Users

To illustrate who AIEXPENSER is built for, here are the target user personas and their typical scenarios:

*   **Salaried Professionals & Freelancers (Personified: *Amit, 28, Software Engineer*)**
    *   *Profile:* Earns a monthly salary. Has 3 bank accounts (salary, savings, joint), 2 credit cards, and a digital wallet.
    *   *Scenario:* Amit struggles to know how much cash he actually has free to spend after factoring in upcoming credit card bills. He needs a unified net liquidity view.
*   **Active Asset Investors (Personified: *Rajesh, 45, Real Estate & Gold Trader*)**
    *   *Profile:* Holds tangible investments (Gold bars, residential plot, mutual funds).
    *   *Scenario:* Rajesh buys gold on dips and pays property taxes annually. He wants to log these assets alongside his liquid cash so his net worth calculations update in real time when asset values rise.
*   **Debt-Leasing Borrowers & Lenders (Personified: *Priya, 32, MBA Graduate*)**
    *   *Profile:* Managing an education loan from a formal bank and small informal debts lent to classmate startups.
    *   *Scenario:* Priya needs to see her bank EMI schedule, mark them as paid monthly, and run simulations to see how paying an extra ₹10,000 this month will shorten her tenure.
*   **Budget-Conscious Savers (Personified: *Sunita, 24, Marketing Executive*)**
    *   *Profile:* Impulsive spender on fashion and dining out.
    *   *Scenario:* Sunita sets a monthly budget of ₹8,000 for "Food & Dining". She needs a strict warning when she hits ₹6,400 (80%) so she stops dining out for the rest of the month.
*   **Financial Enthusiasts (Personified: *Vikram, 35, Finance Blogger*)**
    *   *Profile:* Optimizes every rupee. Tracks debt-to-equity and interest efficiency.
    *   *Scenario:* Vikram wants to audit his interest rates. He uses the AI Architect dashboard to see if his outstanding credit card balance is causing capital erosion and needs immediate liquidation.

---

### 4. Problem Statement & Solution

#### The Problems:
1.  **Financial Fragmentation:** Amit has to log into three different bank apps, check two credit card statements, and open an Excel sheet to calculate his true net worth.
2.  **Debt and EMI Mismanagement:** Priya has no easy way to visualize how much of her monthly ₹15,000 EMI goes toward interest vs. principal, or how prepayments affect her timeline.
3.  **Invisible Capital Erosion:** Sunita carries a credit card balance at 36% APR without realizing it's wiping out the interest gains of her 6% fixed deposits.
4.  **Informal Peer Debts (P2P):** Vikram loans ₹20,000 to a friend for a medical emergency. Neither logs it formally, leading to awkward follow-ups months later.
5.  **Budget Slippage:** Budgets are set in mind but exceeded because transactions aren't immediately tallied against category caps.

#### The Solution (AIEXPENSER):
*   **Centralized Ledger:** A single system of truth that aggregates all assets and liabilities.
    *   *Scenario:* Amit opens the dashboard and sees: *Total Assets: ₹12,00,000 | Total Liabilities: ₹3,00,00,00 | Net Worth: ₹9,00,000*.
*   **Amortization & Simulation:** Automated schedules that track exact principal/interest splits and handle prepayments.
    *   *Scenario:* Priya inputs her loan details. The system generates 120 lines of EMI installments. She clicks "Prepay", types ₹50,000, and immediately sees her tenure shrink from 120 months to 111 months.
*   **Simulated AI Portfolio Audit:** Checks interest-bearing items and portfolio metrics.
    *   *Scenario:* Sunita checks the AI Architect dashboard. The system flags her credit card debt and displays: *Capital Erosion warning: You are losing ₹1,200/month in high-interest APR. Recommended Action: Liquidate wallet cash to pay off Credit Card A*.
*   **Budget threshold alerts:** Automatic tracking of category limits.
    *   *Scenario:* The moment Sunita logs a ₹500 dinner receipt that pushes her Dining Out total to ₹6,500, a bold orange alert highlights the category, signaling she has crossed her 80% safety margin.

---

### 5. Main Features & Scenarios

#### 5.1 Account & Wallet Management
*   **Types:** `BANK`, `CASH`, `CREDIT_CARD`, `INVESTMENT`, and `WALLET`.
*   **Currencies:** Primarily `INR` (supports global configurations like `USD`, `EUR`).
*   **Scenario (Net Liquidity Calculation):**
    *   *Balances:* HDFC Bank (₹50,000), Wallet Cash (₹5,000), Paytm Wallet (₹3,000), ICICI Credit Card (-₹18,000).
    *   *Calculation:* Net Liquidity = ₹50,00,00 + ₹5,000 + ₹3,000 - ₹18,000 = **₹40,000**.
    *   *User view:* The dashboard displays ₹40,000 as "Available Liquid Funds", warning the user that even though bank accounts show ₹50,000, they owe ₹18,000.

#### 5.2 Hierarchical Category Taxonomy
*   **Structure:** Parent Category $\rightarrow$ Subcategories.
*   **Scenario (Nested Categories):**
    *   *Parent:* `TRANSPORT` (Type: Expense)
        *   *Subcategory A:* `Fuel` (Icon: GasPump)
        *   *Subcategory B:* `Cab Rides` (Icon: Car)
        *   *Subcategory C:* `Public Metro` (Icon: Train)
    *   *Benefit:* Enables high-level reporting (e.g., "You spent ₹10,000 on Transport") and granular inspection (e.g., "₹8,000 of that Transport expense was on Cab Rides").

#### 5.3 Double-Entry Transaction Ledger
*   **Types:** `income`, `expense`, `transfer`, `debt`, `repayment`.
*   **Scenario (Inter-Account Transfer):**
    *   *Action:* User withdraws ₹5,000 cash from HDFC ATM.
    *   *Transaction:* Transfer of ₹5,000 from HDFC Bank Account (source) to Cash Wallet (target).
    *   *Ledger state:* HDFC balance decreases by ₹5,000, Cash Wallet balance increases by ₹5,000. Both balances snapshot at transaction time. Net worth remains unchanged.

#### 5.4 Asset Tracker
*   **Types:** `GOLD`, `SILVER`, `VEHICLE`, `REAL_ESTATE`, and `OTHER`.
*   **Scenario (Gold Asset Acquisition):**
    *   *Action:* Rajesh buys gold coins for ₹1,00,000 cash.
    *   *Transactions logged:*
        1.  An expense transaction of ₹1,00,000 from Bank Account.
        2.  An asset entry created for "24K Gold Coins" (Initial Value: ₹1,00,000, Current Value: ₹1,00,000), linked to the expense transaction ID.
    *   *Result:* Balance sheet stays balanced. Liquid cash falls, but physical assets rise by ₹1,00,000.

#### 5.5 P2P Debt & Counterparties
*   **Types:** `FRIEND`, `FAMILY`, `VENDOR`, and `CLIENT`.
*   **Scenario (P2P Lending & Interest Accumulation):**
    *   *Action:* User lends ₹10,000 to "Rahul (Friend)" at a 10% annual simple interest rate, due in 12 months.
    *   *System entry:*
        *   Rahul's contact shows Net Debt: **+₹10,000** (Lent).
        *   Ledger creates a debt transaction reducing Bank Account balance by ₹10,000.
    *   *Scenario Repayment:* 6 months later, Rahul pays back ₹5,000. User logs a repayment transaction. Rahul's net debt status updates to **+₹5,000**.

#### 5.6 Formal Loans & Amortization Scheduler
*   **Scenario (Numeric Car Loan Example):**
    *   *Input:* Car Loan of ₹6,00,000 at 9% interest for 36 months (StartDate: 2026-06-05).
    *   *Auto-calculated EMI:* ₹19,080 per month.
    *   *Amortization Schedule Generation:*
        *   **Month 1 (July 2026):** EMI ₹19,080. Interest component: ₹4,500 (₹6,00,000 $\times$ 9% / 12). Principal component: ₹14,580. Remaining Balance: ₹5,85,420.
        *   **Month 2 (August 2026):** EMI ₹19,080. Interest: ₹4,390.65. Principal: ₹14,689.35. Remaining Balance: ₹5,70,730.65.
    *   *Prepayment Action:* User gets a bonus and prepays ₹1,00,000. The schedule recalculates instantly: outstanding balance drops, interest components for subsequent months shrink, and tenure drops from 36 months to 29 months.

#### 5.7 Budget Enforcement
*   **Scenario (Threshold & Rollover Enforcement):**
    *   *Budget:* "Entertainment" monthly limit of ₹5,000. Threshold: 80% (₹4,000). Rollover: Enabled.
    *   *Month 1 (June):* User spends ₹3,000.
        *   *Alert Status:* Normal.
        *   *Rollover:* ₹2,00,00 (unused buffer) rolls over.
    *   *Month 2 (July):* Budget limit is now ₹7,000 (₹5,000 base + ₹2,000 rolled over).
        *   *Spending tracker:* User spends ₹5,800. The system triggers an alert visual because spending has crossed the 80% mark of the new limit (₹5,800 > ₹5,600).

#### 5.8 Recurring Transactions
*   **Scenario (Auto-Enforced Monthly Rent):**
    *   *Setup:* Monthly rent of ₹22,000 from Bank Account to Landlord, starting June 1st. EntryType: `auto`.
    *   *Execution:* On July 1st, a cron background job runs. It automatically inserts a transfer/expense transaction of ₹22,000 into the ledger, updates HDFC Bank balance, and updates the `nextDueDate` to August 1st. No manual input required.

#### 5.9 AI Architect Engine (Financial Analysis)
*   **Scenario (Portfolio Health Scoring):**
    *   *Input metrics:* Total Assets = ₹15,00,000. Total Liabilities = ₹3,00,000. Liquid Assets = ₹1,50,000. Outstanding Credit Card Debt = ₹60,000.
    *   *Calculations:*
        *   Leverage Ratio = Liabilities / Assets = 3,00,000 / 15,00,000 = **0.20x** (Optimal, score bonus +10).
        *   Liquidity Coverage = Liquid Assets / Liabilities = 1,50,000 / 3,00,000 = **50%** (Moderate).
        *   Credit Card Penalty: CC debt exists (-15 penalty).
        *   *Resulting Score:* **75/100**.
    *   *UI Presentation:*
        *   Health Score circle lights up in Mint Green/Cyan at 75%.
        *   Typewriter console displays: `"Portfolio leverage is secure (0.20x). Urgent Action: Your liquidity coverage is 50%. Liquidate CC debt of ₹60,000 to recover 15 points."`

#### 5.10 Reports & Data Export
*   **Scenario (Tax Audit Export):**
    *   *Action:* User needs to file taxes for the fiscal year.
    *   *Export Request:* Period: `fy` (April 2025 to March 2026), Format: `PDF`.
    *   *Output:* A professional PDF document with a summary cover card showing Total Income, Total Expenses, and Net Savings, followed by categorized lists of business deductions and transaction logs.

---

### 6. User Roles

#### 6.1 Standard User (Basic vs. Pro Tiers)
*   **Basic Tier Scenario:** User logs in, has 1 Bank account and 1 Wallet. Tries to add an Investment account. The app blocks the save action and opens a popup: *"Upgrade to Pro for Unlimited Accounts"*.
*   **Manual Upgrade Scenario:**
    1.  User clicks *"Upgrade to Pro"* and views the payment settings screen.
    2.  Screen displays: *"Transfer ₹999 to Bank of World A/C 001002003 (IFSC: BW0001) or UPI: admin@upi"*.
    3.  User transfers money via Google Pay, takes a screenshot, returns to the app, types transaction ID: `TXN987654321`, uploads the screenshot file, and clicks submit.
    4.  The request goes into a `pending` status. User's plan remains `basic` but shows "Upgrade Pending Review".

#### 6.2 Admin (System Administrator)
*   **Manual Payment Verification Scenario:**
    1.  Admin logs in and navigates to `/admin/payments`.
    2.  Sees a list item: `User: Amit | Plan: Pro (Yearly) | TxnID: TXN987654321 | Evidence: [Image Link]`.
    3.  Admin checks their bank merchant console, confirms receipt of ₹999 matching the transaction ID.
    4.  Admin clicks "Approve".
    5.  The system automatically updates Amit's user record plan to `pro`, sets the trial/subscription expiry, and triggers an email notification to Amit confirming activation.

---

### 7. Core User Stories & Scenarios

#### 7.1 Authentication & Onboarding
*   *Story:* **Email Registration**
    *   *Scenario:* User signs up as `amit@email.com`. An email verification link is sent. User clicks the link, confirming the account, before they can access the dashboard.
*   *Story:* **Onboarding Preference Config**
    *   *Scenario:* On first login, user is blocked by a screen asking: *"Let's set up your wallet"*. User picks English, Currency: INR, theme: Dark, and enters: *Primary Account Name: ICICI Savings | Initial Balance: ₹45,000*. Upon saving, onboarding is marked complete and the user is redirected to `/dashboard`.

#### 7.2 Accounts, Assets & Net Worth
*   *Story:* **Credit Card Due Warnings**
    *   *Scenario:* User adds credit card with Statement Day = 10, Due Day = 25. On the 26th of the month, if balance remains negative, the UI highlights the card card in bright red: *"PAYMENT OVERDUE"*.

#### 7.3 Transactions & Transfers
*   *Story:* **Tagging and Split Transactions**
    *   *Scenario:* User buys groceries and medicines at a superstore for ₹3,000. Logs transaction: `Title: Groceries & Medicines | Category: Household | Tags: [weekly-run, medical]`. Searching for `#medical` in the search bar pulls up this transaction.

#### 7.4 Budgeting & Limits
*   *Story:* **Impulse Spend Alerts**
    *   *Scenario:* User sets a monthly budget of ₹1,000 for "Coffee Shops". By mid-month, they have spent ₹850. The moment the user logs an ₹85 coffee, a toast popup warns: *"You have used 93% of your Coffee Shop budget. Only ₹65 remaining."*

#### 7.5 Peer-to-Peer Debts (P2P)
*   *Story:* **Split bill with roommate**
    *   *Scenario:* User pays electricity bill of ₹4,000. Roommate (Friend) owes half. User registers counterparty "Roommate Rohit". Adds a transaction: `Type: Debt (Lent) | Party: Roommate Rohit | Amount: ₹2,000`. Rohit's ledger balance shows he owes ₹2,000. When Rohit transfers the money back, user logs a `Repayment` of ₹2,000, bringing Rohit's balance back to ₹0.

#### 7.6 Formal Loans & EMIs
*   *Story:* **Home Loan Tracking**
    *   *Scenario:* User inputs SBI Home Loan (₹40,00,000, 8%, 15 years). The system generates 180 months of EMI items. On July 5th, the SBI EMI of ₹38,226 is auto-debited. User opens SBI loan page on the dashboard, clicks "Mark Paid" on Installment #1, and selects HDFC Bank Account. The system deducts ₹38,226 from HDFC balance and logs the EMI payment transaction.

#### 7.7 Simulated AI Analytics
*   *Story:* **Erosion Alert Reaction**
    *   *Scenario:* User checks the AI Architect tab. It notices a credit card carrying a balance of ₹40,000 at 42% APR, while user has ₹80,000 sitting in a 3.5% savings account. The engine advises: *"Interest Efficiency is 14%. You are losing ₹1,400 monthly. Pay off card 'Apex Visa' immediately using your Savings Account to boost health score by 22 points."*

---

### 8. Success Metrics & Targets

*   **DAU/MAU Ratio:** Target > 25% (indicates users are logging transactions in real time rather than back-filling monthly).
*   **Net Worth Capture Rate:** Average user tracking at least 2 accounts and 1 asset within 14 days of sign-up.
*   **Budget Compliance:** Over 60% of users who configure a budget threshold warning spend less than their set limit.
*   **Pro Conversion:** At least 3.5% of active basic users submit manual payments for Pro tier upgrades.
*   **Verification Latency:** Admin approval of manual receipts completed in under 2 hours during business hours.
*   **Ledger Accuracy:** 100% agreement between ledger transactions and current account balances (automatically verified by database constraint checksums).

---

### 9. MVP Scope (Constraints & Operational Scenarios)

The MVP restricts the application to core tracking flows to allow a rapid deployment cycle. Below is the workflow constraints user scenario:

1.  **Auth & Profiles:** User signs up using email, verifies it, and logs in.
2.  **Basic Accounts:** User can add unlimited Bank and Cash accounts, but cannot add Credit Cards (no statement/due cycles) or Investment allocations.
3.  **Basic Categories:** User can select standard categories (Food, Travel, Rent, Salary). Cannot create nested categories (e.g., cannot create "Cabs" inside "Travel").
4.  **Ledger:** User logs income, expense, and transfers. Debt transactions are disabled.
5.  **P2P Debt List:** Simple counterparty registry showing who owes what, without calculating interest over time or tracking repayment timelines.
6.  **Basic Budgeting:** Simple monthly caps. When limits are exceeded, the category bar turns red, but no threshold warnings (80%) are sent.
7.  **Simple Reports:** Static monthly income vs. expense bar charts (no quarterly, custom, or export features).
8.  **Profile Settings:** Select base currency (INR or USD) and theme (Dark/Light).
