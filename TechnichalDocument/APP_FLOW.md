# AIEXPENSER App Flow & UX Specification

This document provides a comprehensive blueprint of the user experience, interaction architecture, layout components, and state transitions for **AIEXPENSER – Smart Finance Dashboard**. It maps out every screen, routing path, user action, dynamic UI behavior, empty state, success notification, and error handling mechanism, ensuring that any developer or AI coding agent can build the frontend with absolute precision.

---

## 1. System Navigation Architecture & Main Layouts

AIEXPENSER utilizes a split routing layout managed client-side by React Router. The application is divided into three access zones:
1. **Public Zone**: Authentication and credential recovery.
2. **Authenticated User Zone**: Core dashboard, ledger, budget, loan, asset tracking, and AI analysis utilities.
3. **Authenticated Admin Zone**: Control panel for subscription approvals and system metrics.

### 1.1 High-Level Navigation Flow

```mermaid
graph TD
    %% Public Routes
    StartNode([User Lands on /]) -->|Unauthenticated| SignIn[Sign In Screen /signin]
    StartNode -->|Authenticated & Onboarded| Dashboard[Dashboard /dashboard]
    StartNode -->|Authenticated & Not Onboarded| Onboarding[Onboarding Wizard /onboarding]
    
    SignIn -->|Click Sign Up| SignUp[Sign Up Screen /signup]
    SignIn -->|Click Forgot Password| ForgotPass[Forgot Password /forgot-password]
    SignUp -->|Submit Form| VerifyEmail[Verify Email Info Page /verify-email]
    VerifyEmail -->|Click Link in Email| EmailConfirm[Email Confirmation /confirmation/:token]
    EmailConfirm -->|Redirect| SignIn
    ForgotPass -->|Submit| ResetPass[Reset Password /reset-password]
    ResetPass -->|Success Redirect| SignIn
    
    %% Onboarding Transition
    SignIn -->|Success Auth & New User| Onboarding
    Onboarding -->|Wizard Complete| Dashboard
    
    %% Authenticated Navigation
    Dashboard -->|Sidebar Navigation| Transactions[Transactions Ledger /transactions]
    Dashboard -->|Sidebar Navigation| Accounts[Accounts Manager /accounts]
    Dashboard -->|Sidebar Navigation| Assets[Assets Tracker /assets]
    Dashboard -->|Sidebar Navigation| Categories[Category Taxonomy /categories]
    Dashboard -->|Sidebar Navigation| Budgets[Budget Ceilings /budget]
    Dashboard -->|Sidebar Navigation| Loans[Loans & P2P Tracker /loans]
    Dashboard -->|Sidebar Navigation| Recurring[Recurring Payments /recurring]
    Dashboard -->|Sidebar Navigation| NetWorth[Net Worth History /net-worth]
    Dashboard -->|Sidebar Navigation| Analysis[AI Architect Diagnostics /analysis]
    Dashboard -->|Sidebar Navigation| Reports[Reports & Exports /reports]
    Dashboard -->|Sidebar Navigation| Settings[User Settings & Pro Billing /settings]
    
    %% Admin Navigation
    Dashboard -->|Admin Role & Admin URL| AdminDash[Admin Dashboard /admin/dashboard]
    AdminDash -->|Sidebar Navigation| AdminUsers[User Registry /admin/users]
    AdminDash -->|Sidebar Navigation| AdminPayments[Receipt Verification /admin/payments]
    AdminDash -->|Sidebar Navigation| AdminSettings[System Settings /admin/settings]
```

### 1.2 Core Layout Structure: `MainLayout`

All routes in the **User Zone** and **Admin Zone** render inside the `MainLayout` container.

*   **Visual Style**: Dark mode glassmorphism (`backdrop-blur-md`, solid charcoal `#0B0F19` base, translucent card panels with `bg-white/5` and border `#ffffff10`). Core fonts are modern sans-serif (*Outfit* or *Inter*).
*   **Sidebar Panel (Desktop)**:
    *   *Logo Area*: SVG icon with cyan/blue gradient text "AIEXPENSER".
    *   *User Profile Card*: Displays user avatar, email address, and a pill badge indicating plan tier (`Basic` or `Pro` in gold text).
    *   *Navigation Group (User)*: Grouped list of links with Lucide icons (`Home`, `ArrowLeftRight`, `Wallet`, `Coins`, `Tags`, `PiggyBank`, `Percent`, `Calendar`, `TrendingUp`, `Sparkles`, `PieChart`, `Settings`).
    *   *Navigation Group (Admin - Conditional)*: Hidden unless user's auth token contains `role: 'admin'`. Grouped under "ADMIN CONTROL" with links: `Dashboard`, `Users`, `Payments`, `System Settings`.
    *   *Sign Out Button*: Located at the bottom. Triggers a confirmation dialog.
*   **Mobile Navigation Bar**:
    *   On screens `< 1024px`, the Sidebar collapses into a slide-out hamburger menu drawer.
    *   A bottom navigation bar provides quick thumb access to: `Dashboard`, `Transactions`, `Accounts`, and `AI Diagnostics`.
*   **Header Bar**:
    *   *Breadcrumbs*: Text links showing current section location (e.g., `Home > Ledgers > Transactions`).
    *   *Global Quick Action Button*: Floating plus icon `+ Add` which opens a dropdown selection: `Add Income`, `Add Expense`, `Add Transfer`.
    *   *Notification Bell*: Displays an indicator if credit card due dates are near, budgets are breached, or P2P debts are overdue.

---

## 2. Onboarding & Authentication Flows

### 2.1 Sign In Screen (`/signin`)

The portal gateway for existing and returning users.

*   **UI Components**:
    *   Centrally aligned glassmorphic form card containing input text fields for **Email** and **Password**.
    *   "Sign In" primary action button with a hover gradient animation.
    *   "Sign In with Google" secondary button displaying the Google logo.
    *   Links: "Forgot password?" and "Create an account".
*   **User Actions & Validation**:
    *   *Client-Side Constraints (Zod)*: Email must follow standard syntax (`email()`). Password must not be empty.
    *   *Input Behavior*: Validation errors display immediately below the active field in red when focusing away (on blur).
    *   *Button Actions*:
        *   `Sign In`: Dispatches `POST /api/users/login`. The button disables and shows a loading spinner during API execution.
        *   `Google Sign In`: Initiates the Google Identity provider API.
*   **Success State**:
    *   Auth credentials verified -> HTTP Only cookie stored -> Redux store populated with profile data.
    *   *Redirect Target*: If `onboardingDone === 0`, redirect to `/onboarding`. Else, redirect to `/dashboard`.
    *   Display positive top-right toast: `"Welcome back, [First Name]!"`
*   **Error States**:
    *   *Invalid Credentials (401)*: Highlights inputs in red and renders notification: `"Invalid email or password combination."`
    *   *Rate Limit Exceeded (429)*: Disables the form for 15 minutes and shows warning banner: `"Too many login attempts. Please try again in 15 minutes."`
    *   *Pending Verification (403)*: Blocks login and shows banner with button: `"Please verify your email before logging in. [Resend Link]"`

---

### 2.2 Sign Up Screen (`/signup`)

The account creation form.

*   **UI Components**:
    *   Glassmorphic card with fields: **First Name**, **Last Name**, **Email**, **Password**, and **Confirm Password**.
    *   "Register Account" primary action button.
    *   Navigation link: "Already have an account? Sign In".
*   **User Actions & Validation**:
    *   *Client-Side Constraints (Zod)*:
        *   First and Last Names: Minimum 2 characters.
        *   Email: Valid email pattern.
        *   Password: Minimum 8 characters, at least one uppercase letter, one lowercase letter, and one number.
        *   Confirm Password: Must match Password field exactly.
    *   *Button Action*: Submitting dispatches `POST /api/users/register`. Disables form inputs during request.
*   **Success State**:
    *   User record created in `pending` status.
    *   *Redirect Target*: Renders the `/verify-email` screen showing a checkmark illustration.
    *   Displays toast: `"Registration successful! Verification email sent."`
*   **Error States**:
    *   *Email Already Registered (409)*: Highlights the email field and displays: `"This email address is already registered."`
    *   *Validation Failure (422)*: Displays explicit field instructions (e.g., `"Passwords do not match"`).

---

### 2.3 Email Verification Screen (`/verify-email`)

A static information screen that holds the user until they complete the email loop.

*   **UI Components**:
    *   Card displaying an envelope icon with a pulse animation.
    *   Headline: `"Verify Your Email Address"`.
    *   Paragraph text instructions: `"We have sent a verification link to amit@email.com. Please click the link to activate your account."`
    *   CTA Action Button: `"Resend Verification Email"` (throttled to once per 60 seconds).
*   **Button Actions**:
    *   `Resend Verification Email`: Dispatches `POST /api/users/resend-verification` (with email payload).
*   **Success State**:
    *   Resend successful -> Toast notification displays: `"A new verification link has been sent to your inbox."`
*   **Error States**:
    *   *Throttled Request*: If clicked before the 60-second cooldown expires, displays: `"Please wait 45 seconds before requesting another email."`

---

### 2.4 Email Confirmation Endpoint Route (`/confirmation/:token`)

Catches the link routing from the user's email client.

*   **UI Components**:
    *   A centered full-page loader that resolves to either a Success Card (large green checkmark) or Failure Card (red alert mark).
*   **Interaction Workflow**:
    *   On mount, extracts `:token` parameter from URL and automatically triggers `POST /api/users/verify-email` with `{ token }`.
*   **Success State**:
    *   Server confirms verification.
    *   Displays page: `"Account Verified Successfully!"` with card details.
    *   Button: `"Proceed to Sign In"`. Clicking routes to `/signin`.
*   **Error States**:
    *   *Invalid/Expired Token (400)*: Displays screen: `"Verification Link Expired"`. Shows secondary button: `"Request New Link"`.

---

### 2.5 Forgot & Reset Password Flow (`/forgot-password`, `/reset-password`)

Self-service password recovery flow.

#### Forgot Password Page
*   **UI Components**: Card with **Email** input field, "Submit Reset Request" button, and link back to Sign In.
*   **Validation**: Email field must contain a valid email format.
*   **Success State**: Toast: `"Password reset instructions sent if email exists."` Renders checkmark state.

#### Reset Password Page
*   **UI Components**: Card with **New Password** and **Confirm Password** input fields. Accessible only via URL format `/reset-password?token=...`.
*   **Validation**: Client verifies password strength rules and matching confirmations.
*   **Success State**: Dispatches API request. Redirects to `/signin` with toast: `"Password updated successfully. Please sign in."`
*   **Error State**: Invalid token -> Displays: `"Expired password reset link."` Redirection link to `/forgot-password`.

---

### 2.6 Onboarding Wizard (`/onboarding`)

A multi-step modal form block that prevents users from reaching the dashboard until their profile is initialised.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Front as Onboarding SPA (/onboarding)
    participant Back as Express Monolith API
    
    User->>Front: Lands on Onboarding Page
    Note over Front: Step 1: Regional Preferences
    User->>Front: Selects Language & Base Currency
    Note over Front: Step 2: Choose Theme
    User->>Front: Selects Dark/Light Mode
    Note over Front: Step 3: Register Initial Account
    User->>Front: Inputs Bank Name & Current Balance (e.g. ₹45,000)
    User->>Front: Clicks "Finish Setup"
    Front->>Back: POST /api/users/onboard (preferences & initial account data)
    Back-->>Front: 200 OK (Updates onboardingDone = 1)
    Front->>User: Redirects to /dashboard with Toast Success
```

*   **UI Components**:
    *   Progress indicator steps bar: `1. Preferences -> 2. Theme -> 3. Accounts`.
    *   *Step 1 Forms*: Base Currency dropdown (`INR`, `USD`, `EUR`, `GBP`), Language selector.
    *   *Step 2 Forms*: Visual card grid to select theme (Dark Obsidian vs Light Slate).
    *   *Step 3 Forms*: Fields for **Initial Account Name** (e.g., "ICICI Savings"), **Account Type** (Default: `BANK`), and **Current Balance** (signed decimal input).
    *   Navigation Controls: "Back" and "Next / Finish Setup" buttons.
*   **Validation**:
    *   Account Name must be greater than 3 characters. Initial balance must be numeric and not empty.
*   **Success State**:
    *   Saves preferences.
    *   Redirects user directly to `/dashboard`.
    *   Plays subtle sound effect (optional) and prints toast: `"Onboarding completed! Welcome to AIEXPENSER."`

---

## 3. Core Dashboard & Net Worth Pages

### 3.1 Main Dashboard Overview (`/dashboard`)

The default landing page for logged-in users, structured as a high-density metric grid.

*   **UI Components & Layout**:
    *   **Metric Row Cards**: 4 glassmorphic counter cards:
        1.  *Net Worth*: Calculated total assets minus total liabilities. Color-coded (emerald green if positive, amber/red if negative).
        2.  *Liquid Funds*: Aggregated balance of `BANK`, `CASH`, and `WALLET` types, subtracting `CREDIT_CARD` balance.
        3.  *Total Assets*: Current value of all tracked assets.
        4.  *Total Liabilities*: Outstanding loans, P2P debts, and credit card balances.
    *   **Main Grid (2 Columns)**:
        *   *Left Column (Visual Analytics)*: Recharts Area Chart showing Net Worth progression over the last 6 months. Hovering shows tooltips with exact values.
        *   *Right Column (Recent Activity Ledger)*: List of the 5 most recent transactions. Each item displays category icon, transaction title, account name, relative date, and formatted currency amount (green text with prefix `+` for income, white/red text with `-` for expense/transfer).
    *   **Footer Audit Alert Banner**: If liquidity falls below 50% of outstanding credit card debt, displays an orange capital erosion alert matching the AI Architect advice.
*   **User Actions**:
    *   *Clicking Account Cards*: Redirects to `/accounts`.
    *   *Clicking Recent Transaction*: Opens Transaction details slide-over pane.
    *   *Clicking Chart Period Toggles*: Buttons `1M`, `3M`, `6M`, `1Y` update the Recharts dataset query parameters dynamically.

---

### 3.2 Net Worth Analytics (`/net-worth`)

Detailed historical view of wealth accumulation.

*   **UI Components**:
    *   Header summary card showing Net Worth change percentage over selected time bounds.
    *   Recharts Stacked Bar Chart displaying Assets (positive bar) and Liabilities (negative bar) side-by-side per month.
    *   Relational breakdown table showing: Account Name | Class | Current Balance | Asset-to-Debt Ratio.
*   **User Actions**:
    *   *Date Range Picker*: Drops down calendar to select start and end months.
    *   *Category Filtering Checkboxes*: Toggle asset classes (e.g. disable `REAL_ESTATE` to show liquidity-only net worth).
*   **Empty State**:
    *   If no historical records exist, renders a placeholder graphic with a caption: `"Tracking history will appear here once you log transactions over multiple calendar periods."`

---

### 3.3 AI Architect Financial Diagnostics (`/analysis`)

The core analytical console executing health diagnostics.

*   **UI Components**:
    *   **Health Score Radial Dial**: Large animated circular progress indicator (0-100 score). Colors adjust dynamically: Green (80-100), Yellow (50-79), Red (0-49).
    *   **Diagnostics Log Console**: Renders like a terminal window (monospaced green font on dark background) with a text typewriter animation displaying systemic analysis logs:
        *   *Leverage Ratio status* (e.g., `"Leverage: 0.15x. Status: EXCELLENT."`)
        *   *Liquidity coverage indicator*
        *   *CC interest drag penalty warnings*
    *   **Actionable Advisory Feed**: List of recommendation cards with high-contrast indicator buttons (e.g. `"Action: Pay off Apex Visa with ₹40,000 from Savings Account to recover +15 Health points."`).
*   **User Actions**:
    *   *Trigger Diagnostics Re-run*: Clicks refresh icon button. This fires `POST /api/ai/audit` (or programmatically recalculates metrics) and plays a processing sweep animation on the radial dial.
    *   *Action Button clicks*: Clicking `"Execute Recommendation"` inside an advisory card opens a pre-filled transaction modal (e.g., Transfer transaction from Savings to Credit Card account).

---

## 4. Financial Ledger & Transaction Management

### 4.1 Accounts Manager (`/accounts`)

The control center for all liquid and investment accounts.

*   **UI Components**:
    *   Net Liquidity header card.
    *   Grid of account cards grouped by account types: `BANK`, `CREDIT_CARD`, `WALLET`, `INVESTMENT`.
    *   *Card Elements*: Account name, currency balance, Lucide icon representing the institution, and status badge. If it is a Credit Card, displays progress bar indicating limit utilization (Spent vs Available Limit) and due warnings.
    *   *Add Account Card*: A dotted-border card at the end of the grid with a plus icon.
*   **User Actions**:
    *   *Create Account*: Click "+ Add Account" -> Opens slide-over drawer with fields: **Account Name**, **Account Type** (dropdown), **Base Currency**, **Current Balance**, **Credit Limit** (conditional), **Statement Day** (conditional), **Due Day** (conditional), **Select Icon**.
    *   *Edit Account*: Click triple-dot menu on card -> Opens drawer with pre-filled inputs.
    *   *Delete Account*: Click "Delete" in account settings -> Triggers password verification modal, soft deletes the record.
*   **Success State**:
    *   Create/Update/Delete resolves -> Screen refetches -> Toast pops: `"Account [Name] has been updated."`
*   **Error State**:
    *   *Pro Limit Breach*: If basic user attempts to add a third account, blocks save action and pops modal: `"Basic Tier Limit Reached. Upgrade to Pro to track unlimited accounts. [Upgrade Now]"`

---

### 4.2 Asset Tracker (`/assets`)

Tracks physical holdings alongside liquid accounts.

*   **UI Components**:
    *   Total Asset Value card (sum of all current valuations).
    *   List of tracked assets (Gold, Land, Vehicles, etc.) showing: Asset Name | Type | Purchase Value | Current Valued Net worth | Unrealized Gains/Losses (percentage and value).
    *   "Acquire New Asset" action button.
*   **User Actions**:
    *   *Add Asset*: Click button -> Opens modal.
        *   *Inputs*: **Asset Name**, **Asset Type** (dropdown), **Acquisition Date**, **Initial Purchase Price**, **Associated Account** (dropdown select to record expense transaction), **Description**.
        *   *Checkbox*: `"Deduct purchase price from associated account ledger"` (triggers a double-entry expense transaction automatically).
    *   *Revalue Asset*: Click "Update Valuation" on asset row -> Opens input to update **Current Value**. Updates total net worth values.

---

### 4.3 Transaction Ledger (`/transactions`)

The detailed double-entry financial logbook.

*   **UI Components**:
    *   **Filter Ribbon Toolbar**:
        *   Search input field (filters by Title, notes, tags).
        *   Account filter dropdown.
        *   Category filter dropdown.
        *   Date Range selector.
        *   Type toggles (Income, Expense, Transfer, Debt, Repayment).
    *   **Ledger Table**:
        *   Columns: Date | Description/Tags | Account | Category | Amount.
        *   Row Actions: Hover shows inline edit (pencil) and delete (trash) icons.
*   **Form Drawer (Add/Edit Transaction)**:
    *   Slide-over panel containing Form Tabs: `Expense`, `Income`, `Transfer`.
    *   *Expense Form Inputs*: **Title**, **Amount**, **Source Account** (dropdown), **Category** (dropdown), **Date/Time**, **Tags** (input space-separated tags), **Notes** (textarea).
    *   *Transfer Form Inputs*: **Title**, **Amount**, **Source Account** (From), **Target Account** (To), **Date/Time**, **Notes**.
*   **State & Validations**:
    *   Amount must be a positive number greater than zero. Source and Target accounts for transfers cannot be the same.
*   **Success & Ledger Updates**:
    *   On submit, dispatches API command, updates Redux store balances, triggers toast: `"Transaction logged successfully."`
*   **Empty State**:
    *   No records match filters -> Displays magnifying glass illustration: `"No transactions match your filters. Try resetting search criteria or [Log a New Transaction]."`

---

### 4.4 Hierarchical Category Manager (`/categories`)

Visual taxonomy configurations.

*   **UI Components**:
    *   Tab views: `Expenses` and `Income`.
    *   Tree structure list of categories. Parent categories can expand/collapse to reveal subcategories.
    *   Each category row shows: Category Name, Icon symbol, associated transaction count, and CRUD action buttons.
*   **User Actions**:
    *   *Add Parent*: Clicks "New Category" -> Inputs **Name**, selects **Icon**, selects **Type** (Income/Expense).
    *   *Add Subcategory*: Clicks nested plus icon next to parent row -> Opens same form with **Parent Category** field locked to selected parent.

---

### 4.5 Budget Ceilings (`/budget`)

Financial constraint controls.

*   **UI Components**:
    *   Budget overview banner: Monthly budget spent percentage progress bar.
    *   List of active budgets. Each card contains:
        *   Target Category (Name & Icon)
        *   Visual ProgressBar showing: Spent Amount vs Limit Ceiling.
        *   *Dynamic Color Indicators*: Green (< 50%), Yellow (50% to 79%), Orange Alert (80% to 99% - warning threshold breached), Solid Red (>= 100% - budget exceeded).
        *   Status text: `"Remaining: ₹1,200 | Rollover active: Yes"`.
*   **User Actions**:
    *   *Configure Budget*: Click "New Budget" -> Selects **Category**, inputs **Monthly Limit**, configures **Warning Threshold %** (Default: 80%), checks **Enable Rollover** toggle.
*   **Success States**:
    *   Transaction log breaches threshold -> UI triggers instant toast banner alert: `"Warning: You have used 82% of your Food & Dining budget."`

---

### 4.6 Recurring Payments Schedule (`/recurring`)

Automated transaction scheduler.

*   **UI Components**:
    *   List of recurring transaction schedules showing: Name | Source Account | Frequency | Amount | Next Run Date | Auto-Execute Status.
    *   "New Recurring Schedule" button.
*   **User Actions**:
    *   *Add Schedule*: Inputs: **Title**, **Amount**, **Category**, **Source Account**, **Start Date**, **Frequency** (Daily, Weekly, Monthly, Yearly), **Execution Type** (`auto` - background job runs silently, `manual` - sends dashboard notification toast for user approval before execution).

---

## 5. Debt & Loan Management (P2P & Formal)

The `/loans` page contains a split tab layout separating informal peer-to-peer debts from bank loans.

### 5.1 Tab 1: P2P Debt & Counterparties

Tracks informal loans lent to or borrowed from contacts.

*   **UI Components**:
    *   **Counterparty Registry Sidebar**: List of registered contacts (friends, family, clients) displaying name, group type, and net balance due (emerald green if they owe you money, crimson red if you owe them).
    *   **Transaction Log Panel**: Active ledger of loans matching selected contact.
*   **User Actions**:
    *   *Register Counterparty*: Click "New Contact" -> Inputs: **First Name**, **Last Name**, **Type** (`FRIEND`, `FAMILY`, `VENDOR`, `CLIENT`).
    *   *Record Loan*: Clicks "+ Record Debt" -> Selects contact, inputs: **Type** (`LENT` or `BORROWED`), **Amount**, **Source/Target Account** (dropdown), **Interest Rate** (optional percentage), **Due Date**.
    *   *Settle Balance*: Clicks "Settle Up" -> Opens confirmation modal. User inputs repayment amount and payment account. API processes `REPAY_IN` or `REPAY_OUT` double-entry ledger update, reducing net contact balance.

---

### 5.2 Tab 2: Formal Bank Loans & Amortization Scheduler

Manages structured bank loans (e.g. Home, Car, Education loans) and calculates exact amortization tables.

*   **UI Components**:
    *   List of active formal loans showing: Bank Name | Loan Class | Principal | Current Balance | EMI Amount | Progress bar of loan repaid.
    *   *Amortization Details Sidebar*: Opens on loan card selection. Displays:
        *   Loan breakdown metadata (Interest rate, tenure remaining).
        *   Chronological list of all installment payments.
        *   Each installment row shows: Installment Number, Due Date, Principal Component, Interest Component, Remaining Balance, and Status Badge (`PENDING`, `PAID`, `OVERDUE`).
        *   Action button next to next pending installment: `"Mark Paid"`.
        *   Header options: `"Simulate Prepayment"` and `"Execute Prepayment"`.
*   **Prepayment Simulation Panel**:
    *   Floating interactive card tool inside details view.
    *   *User Input*: Slider or input field to enter a **Prepayment Amount**.
    *   *Real-time Calculation Output*: Text description updates: `"Prepaying ₹50,000 this month will reduce your remaining tenure from 36 to 29 months and save ₹14,200 in interest expenses."`
*   **Button Actions**:
    *   `Mark Paid` on Installment: Opens account debit dialog. Dispatches request to deduct EMI amount from liquid account, marks installment state to `PAID`, updates loan remaining balance.
    *   `Execute Prepayment`: Opens confirmation dialog. User inputs prepayment amount and account. Recalculates amortization array instantly.
*   **Success State**:
    *   Toast pops: `"Installment #12 marked as Paid. Account balance updated."`

---

## 6. Reporting & Data Export (`/reports`)

Comprehensive analytics page for financial audits.

*   **UI Components**:
    *   **Visualizations Panel**:
        *   Recharts Pie Chart: Spent category distribution (e.g., Food 25%, Rent 40%, Transport 15%). Hovering isolates segments.
        *   Recharts Double-Bar Chart: Monthly Income vs Expenses.
    *   **Document Generation Card**:
        *   Dropdown selects: **Reporting Period** (`Current Month`, `Last Quarter`, `Financial Year`, `Custom Date Range`).
        *   Selector Group for **Export Format**: `PDF Document`, `CSV Spreadsheet`, `Full JSON Backup`.
        *   "Generate Export" primary CTA button.
*   **User Actions & Download Flow**:
    *   *Clicking Generate*: Button enters loading state: `"Compiling Financial Data..."`.
    *   *Download Execution*: Express backend compiles PDF (using PDFKit) or CSV, returns byte stream, browser triggers system file save dialog.
*   **Success State**:
    *   Toast notification: `"Report successfully generated! Download starting..."`

---

## 7. Premium Upgrade Flow (Basic vs Pro)

AIEXPENSER enforces basic limits (e.g. maximum 2 active accounts, no nested categories, static reports) which can be unlocked by upgrading to the Pro plan.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant App as Front SPA (/settings)
    participant Storage as Receipt Bucket (S3/Multer)
    participant API as Express API (/api/users)
    
    User->>App: Clicks "Upgrade to Pro"
    Note over App: System shows bank transfer instructions & credentials
    User->>App: Inputs external Bank Transaction ID & selects receipt Screenshot file
    App->>Storage: Uploads screenshot image file
    Storage-->>App: Returns uploaded Image URL
    App->>API: POST /api/users/upgrade-request (TxnID, ImageURL)
    API-->>App: 200 OK (Updates user plan status to 'basic', but sets upgrade_status = 'pending')
    Note over App: App shows "Verification Pending Review" Banner
```

*   **UI Components**:
    *   **Upgrade Modal/Route Pane**:
        *   Header banner showcasing Pro benefits (Unlimited Accounts, AI Advisor Diagnostics, Automated PDF Exports).
        *   *Manual Payment Instruction Block*: Renders explicit instructions: `"Transfer ₹999 to bank account 'AIEXPENSER CORP', IFSC: BW0001, A/C: 001002003 OR pay via UPI ID: admin@upi"`
        *   *Payment Proof Form Card*: Input field for **Transaction Reference ID** (numeric) and **File Upload Area** (drag-and-drop boundary for screenshot images).
        *   "Submit Upgrade Request" button.
*   **State Controls**:
    *   If a request is active, the upload form is replaced by an hourglass icon and a status message: `"Upgrade Request Pending Review. Our admin team verifies transactions within 2 hours."`
*   **Success State**:
    *   Upload complete -> Request dispatched -> Toast notification: `"Payment proof received. Your plan will update once verified."`

---

## 8. Admin Portal Flows

The admin panel is accessible only to accounts authenticated with the `admin` role.

### 8.1 Admin Dashboard (`/admin/dashboard`)

*   **UI Components**:
    *   Metric widgets displaying system metrics: Total Registered Users | Active Subscriptions | Processing Volume (₹) | Pending Approvals count.
    *   Visual trend charts showing user acquisition rates.

---

### 8.2 User Account Registry (`/admin/users`)

*   **UI Components**:
    *   Tabular list of all platform users showing: Registered Date | Email Address | Role (User/Admin) | Plan (Basic/Pro) | Account Status (Active/Blocked).
    *   Row actions: Toggle Block/Unblock account, Switch Role.
*   **Success State**:
    *   Clicking "Block" -> Confirms prompt -> User session terminated on next heartbeat request -> User lands on `/signin` showing a blocked account notification.

---

### 8.3 Admin Payment Verification Portal (`/admin/payments`)

The central dashboard for managing pending Pro subscriptions.

*   **UI Components**:
    *   Grid of pending payment approvals. Each card displays:
        *   Requester name and email.
        *   Transaction Reference ID.
        *   Date of submission.
        *   Thumbnail of uploaded screenshot image.
        *   Action buttons: `"Approve Subscription"` (Emerald Green) and `"Reject Submission"` (Crimson Red).
*   **User Actions & States**:
    *   *Click Image Thumbnail*: Opens a full-screen image lightbox modal to inspect the payment slip details closely.
    *   *Approve Action*: Clicks Approve -> System prompt: `"Confirm receipt of ₹999 matching TXN ID?"` -> Dispatches approval request -> User plan state updates to `pro`.
    *   *Reject Action*: Clicks Reject -> Opens text input modal: `"Reason for rejection (sent to user via email)"` -> Dispatches rejection request -> User status resets to basic, banner updates.
*   **Empty State**:
    *   No pending payments exist -> Displays shield check icon: `"All payment proofs verified. Queue is empty!"`

---

## 9. Global System States & Exception Dictionary

To prevent "dead ends" in the application flow, the following UX fallbacks are configured globally.

### 9.1 Unified Loading States
*   **Skeleton Loaders**: Avoid blank screens. When fetching API data, table rows, cards, and charts display shimmering placeholders matching their exact wireframe layouts.
*   **Primary Page Loader**: Spinners are restricted to page navigation redirects, centering a stylized circular track with a gradient accent.

### 9.2 Empty States Dictionary
Every list, table, and data grid must render a friendly graphic placeholder, text description, and key action button if empty:

| Route | Trigger Condition | Visual Component | Descriptive Caption Text | CTA Action Target |
| :--- | :--- | :--- | :--- | :--- |
| `/dashboard` | No accounts configured | Wallet Outline Graphic | `"Welcome! Let's register your first bank account to generate your net worth ledger."` | Button: `Create Account` |
| `/transactions` | Ledger matches 0 items | Magnifying Glass | `"We couldn't find any transactions matching these filter parameters."` | Button: `Reset Filters` |
| `/budget` | No category budgets set | Piggy Bank Outline | `"You have not set any spending ceilings yet. Prevent impulse spending by setting one now."` | Button: `Create Budget` |
| `/loans` | No P2P contacts added | Contacts User Icon | `"No counterparties registered. Keep track of informal lending by adding your first contact."` | Button: `Add Contact` |
| `/recurring` | No schedules created | Calendar Clock Icon | `"No automated payments scheduled. Track recurring bills like Netflix or rent effortlessly."` | Button: `Create Schedule` |

### 9.3 Error States & Boundaries
*   **Universal API Error Toasts**:
    *   *Network Timeout (504)*: Displays toast `"Connection timeout. The server took too long to respond. Please check your internet connection."`
    *   *Server Crashing (500)*: Displays toast `"Something went wrong on our end. Our engineering team has been notified."`
*   **React Error Boundary Screen**:
    *   If a components code crashes due to rendering exceptions, the app catches the exception to prevent white screens, rendering a card:
        *   Title: `"Dashboard Component Error"`
        *   Details: Collapsible stack trace.
        *   Action Button: `"Reload Dashboard Panel"` (re-mounts state).
