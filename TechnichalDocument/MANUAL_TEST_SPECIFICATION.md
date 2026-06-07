# AIEXPENSER – Manual Test Case Specification Document

This document outlines the comprehensive manual test suite for **AIEXPENSER – Smart Finance Dashboard**. It covers all modules, end-to-end user journeys, and edge cases, aligning with the Product Requirements Document (PRD), Backend Schema, and App Flow Specification.

---

## 1. Document Overview & Test Methodology

### 1.1 Scope of Manual Testing
This document defines testing instructions for the core application pages, boundary limits, client/server validation routines, double-entry transactional accuracy, AI diagnostics, and role-based access levels (User vs. Admin).

### 1.2 Testing Typology Definitions
*   **Positive (Happy Path):** Validating successful user flows when inputs conform to system expectations.
*   **Negative:** Checking appropriate error handling, input validation bounds, state restrictions, and security boundaries.
*   **UI/UX & Responsiveness:** Verifying layout structure, colors, animations, responsive breakpoints, loading skeletons, and interactive element transitions.
*   **Boundary Value (BVT):** Evaluating performance and constraints at critical limit thresholds (e.g., plan restrictions, maximum inputs, numeric limits).

### 1.3 Test Environment Setup Prerequisites
1.  **Browser:** Google Chrome (v110+), Mozilla Firefox (v105+), or Safari (v16+).
2.  **Viewports:** Desktop (1440x900, 1920x1080) and Mobile (375x812 iPhone X, 412x915 Pixel 7).
3.  **Default Currency:** `INR (₹)` (unless USD/EUR selected during onboarding).
4.  **Database Initial State:** Freshly seeded database or a specific test user profile context as defined in the test case prerequisites.

---

## 2. Test Case Template & Concrete Example

Below is the structured markdown table template used for all manual test cases in this suite.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_EXAMPLE_01** | Page Name | Short objective of the test. | Initial system state, user logs, accounts, etc. | 1. Step 1<br>2. Step 2<br>3. Step 3 | Explicit user interface updates, database state changes, alerts. | Positive / Negative / UI-UX / Boundary |

### Concrete Example: User Registration and Login Workflow

The table below demonstrates a complete, step-by-step manual verification workflow for registering a new user, verifying email constraints, and performing an authenticated sign-in.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_AUTH_EX_01** | Sign Up Screen `/signup` | Verify successful registration of a new user with valid inputs. | 1. DB contains no user with email `testqa@aiexpenser.com`. | 1. Navigate to `/signup`.<br>2. Enter `John` in First Name, `Doe` in Last Name.<br>3. Enter `testqa@aiexpenser.com` in Email.<br>4. Enter `Password@123` in Password field.<br>5. Click the "Register Account" button. | 1. Page redirects to `/verify-email`.<br>2. Green toast notification displays: `"Registration successful! Verification email sent."`<br>3. An email is dispatched containing a verification token. | Positive |
| **TC_AUTH_EX_02** | Sign Up Screen `/signup` | [IGNORED] Verify error validation and prevention of registration when passwords do not match. | 1. Access to `/signup` form. | N/A (Only single password field is used) | N/A | Negative |
| **TC_AUTH_EX_03** | Sign In Screen `/signin` | Verify email verification block on a newly registered, unverified account. | 1. Account `testqa@aiexpenser.com` registered but verification link NOT clicked. | 1. Navigate to `/signin`.<br>2. Enter `testqa@aiexpenser.com` and `Password@123`.<br>3. Click "Sign In". | 1. Login is blocked (403 status).<br>2. Red warning banner displays: `"Please verify your email before logging in. [Resend Link]"`. | Negative |
| **TC_AUTH_EX_04** | Email Confirmation `/confirmation/:token` | Verify verification token confirmation and transition to active status. | 1. Token sent to `testqa@aiexpenser.com` is valid and active. | 1. Click the link in the registration email (routes to `/confirmation/valid_token`).<br>2. Wait for loading screen to resolve. | 1. Screen displays a large green checkmark with text: `"Account Verified Successfully!"`<br>2. A button `"Proceed to Sign In"` is rendered.<br>3. Clicking the button redirects the user to `/signin`. | Positive |
| **TC_AUTH_EX_05** | Sign In Screen `/signin` | Verify successful authentication for a verified user and redirect to onboarding if brand new. | 1. Account `testqa@aiexpenser.com` is verified, `onboardingDone` flag in DB is `0`. | 1. Navigate to `/signin`.<br>2. Enter `testqa@aiexpenser.com` and `Password@123`.<br>3. Click "Sign In". | 1. Redux store is populated with user profile.<br>2. Page redirects to `/onboarding`.<br>3. Toast notification displays: `"Welcome back, John!"`. | Positive |
| **TC_AUTH_EX_06** | Sign In Screen `/signin` | Verify rate limiting behavior on consecutive failed attempts. | 1. User is on `/signin`. | 1. Input valid email but type an incorrect password.<br>2. Submit the form 5 times in rapid succession. | 1. On the 5th attempt, login request fails with 429 status.<br>2. Error toast notification displays: `"Too many login attempts. Please try again in 15 minutes."` | Boundary Value |
| **TC_AUTH_EX_07** | Sign In Screen `/signin` | Verify layout responsiveness, typography alignment, and glassmorphic aesthetics. | 1. Web application running. | 1. Open `/signin` on Desktop viewport (1920x1080).<br>2. Resize viewport dynamically down to mobile width (375px).<br>3. Observe input alignments, shadows, and fonts. | 1. Centered card adapts smoothly to mobile layout (100% width with margins).<br>2. Outfit/Inter fonts load correctly.<br>3. Glassmorphic card styling matches dark mode spec (`backdrop-blur-md`, dark blue/charcoal background, border `#ffffff10`). | UI/UX |

## 3. Comprehensive Manual Test Suites

### 3.1 User Authentication Module

This suite verifies registration constraints, password recovery flows, session tokens, rate limiting, and security validations.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_AUTH_01** | Sign Up `/signup` | Verify email uniqueness constraint during registration. | 1. Email `amit@email.com` is already registered in the system. | 1. Open `/signup`.<br>2. Fill details with Email: `amit@email.com`.<br>3. Click "Register Account". | 1. Registration is rejected.<br>2. Email field is highlighted in red.<br>3. Error message appears: `"This email address is already registered."` | Negative |
| **TC_AUTH_02** | Sign Up `/signup` | Verify password strength validation constraints. | 1. Access to `/signup` form. | 1. Input valid name and email.<br>2. Try registering with password `123` (too short).<br>3. Try registering with `password123` (no uppercase).<br>4. Try registering with `PASSWORD123` (no lowercase). | 1. System blocks submission on blur / submit.<br>2. Text validation lists: `"Password must be at least 8 characters, with 1 uppercase letter, 1 lowercase, and 1 number."` | Boundary Value |
| **TC_AUTH_03** | Verify Email `/verify-email` | Verify Resend verification cooldown timer behaviour. | 1. User has completed `/signup` and is sitting on `/verify-email`. | 1. Click "Resend Verification Email".<br>2. Observe toast notification.<br>3. Immediately click "Resend Verification Email" again. | 1. First click shows toast: `"A new verification link has been sent to your inbox."`<br>2. Cooldown timer triggers. Second click triggers red toast: `"Please wait 45 seconds before requesting another email."` | Boundary Value |
| **TC_AUTH_04** | Confirmation `/confirmation/:token` | Verify invalid/expired token link rejection. | 1. URL token is expired or altered. | 1. Navigate to `/confirmation/invalid_or_expired_token`. | 1. Loader resolves to Failure Card showing a red cross icon.<br>2. Header displays: `"Verification Link Expired"`.<br>3. Button `"Request New Link"` is rendered. | Negative |
| **TC_AUTH_05** | Forgot Password `/forgot-password` | Verify password reset request email dispatch. | 1. User account `amit@email.com` exists. | 1. Navigate to `/forgot-password`.<br>2. Input `amit@email.com` and click "Submit Reset Request". | 1. Screen displays checkmark check state.<br>2. Toast notifies: `"Password reset instructions sent if email exists."` | Positive |
| **TC_AUTH_06** | Reset Password `/reset-password` | Verify reset link validation and password updates. | 1. Valid password token exists in reset URL. | 1. Navigate to `/reset-password?token=valid_token`.<br>2. Input matching passwords `NewSecurePass@99` and submit. | 1. Form redirects to `/signin`.<br>2. Success toast: `"Password updated successfully. Please sign in."` | Positive |
| **TC_AUTH_07** | Sign Up `/signup` | Verify XSS script injection prevention in Name fields. | 1. Access to `/signup` form. | 1. In First Name field, enter: `<script>alert('XSS')</script>`.<br>2. Enter other details validly and click "Register Account". | 1. System sanitizes inputs before saving or rendering.<br>2. The script string is rendered strictly as plain text (escaped HTML entities) in user settings profile, and no alert popup execution triggers. | Negative |
| **TC_AUTH_08** | Login `/signin` | Verify manual JWT session cookie tamper rejection. | 1. User is logged in and sitting on `/dashboard`. | 1. Open Browser DevTools -> Application -> Cookies.<br>2. Locate Access Token JWT cookie.<br>3. Edit a single character in the JWT payload/signature block.<br>4. Refresh the webpage. | 1. Backend API returns `401 Unauthorized` due to invalid signature.<br>2. Frontend redirects user immediately to `/signin`. | Negative |
| **TC_AUTH_09** | Reset Password `/reset-password` | Verify reset password token expiration checks. | 1. User requested reset password link. Expiry timestamp `passwordResetExpiry` has passed in DB. | 1. Click the link in the reset password email.<br>2. Fill new password and submit. | 1. Request rejected with `400 Bad Request`.<br>2. Page display: `"Expired password reset link."`<br>3. Redirect link to `/forgot-password` renders. | Negative |
| **TC_AUTH_10** | Settings `/settings` | Verify theme transition stability (Flash prevention). | 1. User is logged in. | 1. Open settings pane.<br>2. Toggle theme rapidly from `Dark Obsidian` to `Light Slate` and back 5 times. | 1. Theme transition is smooth without flashing white screens.<br>2. Tailwind/CSS variables apply instantly across all DOM sub-elements. | UI/UX |
| **TC_AUTH_11** | Auth API | Verify secure HttpOnly and SameSite cookie attributes. | 1. User successfully authenticated. | 1. In Chrome, inspect cookie attributes under DevTools -> Application -> Cookies. | 1. `Access Token` cookie has `HttpOnly` enabled (checked).<br>2. `Secure` flag is active (checked).<br>3. `SameSite` attribute is set to `Lax` (checked). | UI/UX |

---

### 3.2 Onboarding Wizard Module

This suite verifies multi-step preference settings, theme selections, initial account registrations, boundary input limits, step state persistence on refreshes, and navigation routing blocks.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_ONB_01** | Onboarding `/onboarding` | Verify multi-step wizard navigation restrictions. | 1. User logged in, `onboardingDone` is `0`. | 1. Try to navigate to `/dashboard` directly via URL.<br>2. Try to click "Next" on Step 1 without selecting currency. | 1. SPA router blocks `/dashboard` request, redirecting user back to `/onboarding`.<br>2. Step 1 requires currency selection to enable "Next". | Negative |
| **TC_ONB_02** | Onboarding `/onboarding` | Verify initial bank account creation validation during onboarding Step 3. | 1. On Step 3 of Onboarding. | 1. Enter `SBI` (3 characters) in Account Name.<br>2. Enter `abc` in Initial Balance.<br>3. Click "Finish Setup". | 1. Fields show validation errors: Name must be >= 3 characters, balance must be numeric.<br>2. Submission is disabled. | Negative |
| **TC_ONB_03** | Onboarding `/onboarding` | Verify successful onboarding configuration completes setup. | 1. User is on `/onboarding`. | 1. Step 1: Select `INR` and English.<br>2. Step 2: Select `Dark Obsidian` theme card.<br>3. Step 3: Input `ICICI Savings` and `45000`. Click "Finish Setup". | 1. Config saves to database.<br>2. User is redirected to `/dashboard`.<br>3. Toast displays: `"Onboarding completed! Welcome to AIEXPENSER."` | Positive |
| **TC_ONB_04** | Onboarding `/onboarding` | Verify onboarding step persistence on browser refresh. | 1. User is on Step 2 (Theme selection) of onboarding wizard. | 1. Refresh browser dynamically.<br>2. Check wizard step. | 1. Wizard reloads and maintains Step 2 state.<br>2. User is not kicked back to Step 1. | UI/UX |
| **TC_ONB_05** | Onboarding `/onboarding` | Verify wizard step progress indicator UI status colors and icons. | 1. User is currently on Step 2 (Theme choice) of onboarding. | 1. Observe the progress wizard bar component at the top. | 1. Step 1 (Preferences) is highlighted with green checkmark (representing completion).<br>2. Step 2 is highlighted with pulsing cyan border (representing active step).<br>3. Step 3 (Accounts) is greyed out. | UI/UX |
| **TC_ONB_06** | Onboarding `/onboarding` | Verify initial balance boundary limits. | 1. On Step 3 of Onboarding. | 1. In Initial Balance field, enter: `9999999999999.99` (too large). Finish Setup. | 1. Wizard blocks completion.<br>2. Red highlight warning displays: `"Initial Balance exceeds maximum permitted size limit."` | Boundary Value |

### 3.3 Main Dashboard Module

This suite verifies aggregate calculations, recent activity feeds, multi-currency toggles, quick action headers, and empty states.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_DASH_01** | Dashboard `/dashboard` | Verify Net Worth and Liquid Funds aggregation calculations. | 1. User has following accounts: Bank A (₹50,000), Cash Wallet (₹5,000), Credit Card A (-₹15,000), Gold Asset (₹1,00,000). | 1. Log in and load `/dashboard`.<br>2. Read values in "Net Worth" and "Liquid Funds" cards. | 1. Net Worth displays: `₹1,40,000` (50k + 5k - 15k + 100k).<br>2. Liquid Funds displays: `₹40,000` (50k + 5k - 15k). | Positive |
| **TC_DASH_02** | Dashboard `/dashboard` | Verify recent transaction ledger layout and formatting. | 1. Recent transactions include an income of ₹10,000 and expense of ₹500. | 1. View the "Recent Activity Ledger" panel. | 1. Income shows emerald green text: `+₹10,000.00`.<br>2. Expense shows white/red text: `-₹500.00`.<br>3. Clicking any transaction row opens the detail slide-over pane. | UI/UX |
| **TC_DASH_03** | Dashboard `/dashboard` | Verify empty state displays when no accounts are configured. | 1. A new user completes onboarding but has no accounts (or soft deletes them). | 1. Log in and view `/dashboard`. | 1. Core metric cards show `₹0.00`.<br>2. Wallet Outline Graphic displays in center.<br>2. Headline reads: `"Welcome! Let's register your first bank account..."` with "Create Account" CTA. | UI/UX |
| **TC_DASH_04** | Dashboard `/dashboard` | Verify Credit Card erosion alert banner triggers on low liquidity. | 1. Liquid funds = ₹10,000.<br>2. Outstanding Credit Card debt = ₹30,000 (CC Debt > 50% liquidity). | 1. Navigate to `/dashboard` home. | 1. A prominent orange alert banner displays in the footer.<br>2. Text warns: `"Capital Erosion Warning: High CC debt drag. Liquidate CC debt immediately."` | Positive |
| **TC_DASH_05** | Dashboard `/dashboard` | Verify multi-currency conversion toggle in header. | 1. User has base currency `INR` and settings has currency toggle enabled. | 1. Change setting from `INR` to `USD`. Set rate conversion mock (e.g. ₹80 = $1).<br>2. View metrics cards on `/dashboard`. | 1. Dashboard displays currency prefix symbols as `$`.<br>2. Value metrics convert (e.g. Net Worth of ₹80,000 updates to `$1,000.00`). | Positive |
| **TC_DASH_06** | Dashboard `/dashboard` | Verify quick action dropdown button menu choices and routing. | 1. Authenticated user logged in. | 1. Click the floating `+ Add` button in the header.<br>2. Click `Add Expense` option. | 1. Quick action dropdown menu renders below breadcrumbs with options: `Add Income`, `Add Expense`, `Add Transfer`.<br>2. Clicking `Add Expense` opens the pre-opened transaction modal immediately. | UI/UX |
| **TC_DASH_07** | Dashboard `/dashboard` | Verify active visual indicator highlights in navigation sidebar. | 1. User is on `/dashboard`. | 1. Observe the Sidebar layout menu links. | 1. The `Home` link is highlighted in active gradient state (emerald/cyan text).<br>2. Other links (e.g., Transactions, Budgets) remain inactive in dim grey text. | UI/UX |

### 3.4 Net Worth Analytics Module

This suite verifies historical net worth trends, chart period scales, asset class filtration updates, tooltips coordinates, and custom date bounds picker.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_NW_01** | Net Worth `/net-worth` | Verify Net Worth historical chart date period toggles. | 1. User has transaction history spanning 12 months. | 1. Select `1M`, `3M`, `6M`, `1Y` buttons above the Recharts Area Chart. | 1. Chart canvas updates immediately.<br>2. Hovering over chart nodes renders tooltip overlay detailing date and net worth value. | Positive |
| **TC_NW_02** | Net Worth `/net-worth` | Verify asset class filtering updates the stacked bar charts. | 1. User has liquid assets and real estate assets. | 1. Navigate to `/net-worth`.<br>2. Deselect the `REAL_ESTATE` asset class checkbox. | 1. Chart recalculates to show only liquid asset heights.<br>2. Summary cards change values to show liquidity-only metrics. | Positive |
| **TC_NW_03** | Net Worth `/net-worth` | Verify Recharts canvas responsiveness and alignment. | 1. Net worth details chart running. | 1. Load `/net-worth` on Desktop (1920x1080).<br>2. Resize viewport to Mobile (375x812). | 1. The stacked bar chart container auto-scales width cleanly.<br>2. X-axis tick labels thin out or rotate to prevent label overlapping text. | UI/UX |
| **TC_NW_04** | Net Worth `/net-worth` | Verify interaction tooltips on Recharts line chart hover. | 1. Chart populated with multi-month data points. | 1. Hover mouse pointer over the highest vertex in the Area Chart. | 1. Tooltip card pops up at coordinate point.<br>2. Renders exact month label (e.g., "September 2026") and numeric amount with exact decimal formatting (e.g., `₹12,450.50`). | UI/UX |
| **TC_NW_05** | Net Worth `/net-worth` | Verify relational asset-to-debt ratio calculations accuracy. | 1. Total Assets: ₹10,00,000. Total Liabilities: ₹2,00,000. | 1. View the relational breakdown table at the bottom. | 1. Table displays asset-to-debt ratio as: `5.00x` (10k / 2k). | Positive |
| **TC_NW_06** | Net Worth `/net-worth` | Verify calendar date range picker boundary limits. | 1. Date Range Picker is accessible. | 1. Click Calendar dropdown.<br>2. Select Start Date: `Jan 2026`, Select End Date: `Dec 2025` (End Date before Start Date). | 1. Range selection is blocked or auto-corrects.<br>2. System displays validation check or auto-adjusts End Date to match Start Date. | Boundary Value |

---

### 3.5 Accounts Management Module

This suite verifies account creation parameters, credit card configs, basic plan limit enforcement, soft deletion safety, default selection settings, and database constraints.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_ACC_01** | Accounts `/accounts` | Verify creation of standard liquid bank account. | 1. User is on Basic tier with 0 accounts. | 1. Click "+ Add Account" dotted card.<br>2. Enter `HDFC Bank`, Account Type: `BANK`, Balance: `25000`. Select Icon.<br>3. Click Save. | 1. Account Card appears in grid showing `₹25,000.00`.<br>2. Toast notification displays: `"Account HDFC Bank has been updated."` | Positive |
| **TC_ACC_02** | Accounts `/accounts` | Verify Credit Card billing configurations inputs. | 1. User opens "Add Account" drawer. | 1. Set Account Type to `CREDIT_CARD`.<br>2. Observe conditional fields.<br>3. Input Limit: `100000`, Statement Day: `10`, Due Day: `25`. Save. | 1. Card displays limit utilization progress bar: `₹0 / ₹1,00,000`.<br>2. Due statement text is visible on the card body showing Statement/Due cycle dates. | Positive |
| **TC_ACC_03** | Accounts `/accounts` | Verify Basic Plan limit restricts adding more than 2 accounts. | 1. User plan is `basic`. User has 2 active accounts. | 1. Click "+ Add Account".<br>2. Fill in account details and click Save. | 1. Save is blocked.<br>2. Modal dialog popup locks screen: `"Basic Tier Limit Reached. Upgrade to Pro to track unlimited accounts. [Upgrade Now]"` | Boundary Value |
| **TC_ACC_04** | Accounts `/accounts` | Verify account soft delete safety routine. | 1. User has account `Cash Wallet` with balance ₹5,000. | 1. Click triple-dot menu on `Cash Wallet` card -> Click Delete.<br>2. Confirm password in verification modal.<br>3. Click Submit. | 1. Card is removed from active workspace.<br>2. Liquid funds total is recalculated.<br>3. DB records `isDeleted = 1` timestamp instead of deleting physical row. | Positive |
| **TC_ACC_05** | Accounts `/accounts` | Verify decimal floating-point precision on account balance entry. | 1. Open "Add Account" drawer. | 1. Enter Name `Savings Card`. Balance value: `12345.67`. Save. | 1. Account card shows exact decimal formatting `₹12,345.67`.<br>2. DB stores values in `decimal(15,2)` preventing rounding drift. | Positive |
| **TC_ACC_06** | Accounts `/accounts` | Verify balance validation boundary limits. | 1. Open Add Account drawer. | 1. In Balance field, enter: `9999999999999.99` (too large). Save. | 1. Form blocks submission.<br>2. Error text: `"Balance value exceeds maximum limit size."` | Boundary Value |
| **TC_ACC_07** | Accounts `/accounts` | Verify default account setting selection logic. | 1. User has Bank A (Default) and Bank B. | 1. Open Bank B edit drawer.<br>2. Check: `"Set as default wallet"` and save.<br>3. Open "Add Transaction" modal. | 1. Form automatically auto-selects `Bank B` in Source Account dropdown field.<br>2. Bank A is no longer default flag in DB. | Positive |
| **TC_ACC_08** | Accounts `/accounts` | Verify Credit Card overdue billing state warning. | 1. CC Statement Day: 10th. Due Day: 25th of month. CC Balance is negative (outstanding bill due). | 1. Advance calendar system date manually to the 26th.<br>2. View Credit Card card in accounts view. | 1. CC card highlights in bright red border.<br>2. Warning badge text renders: `"PAYMENT OVERDUE"`. | Boundary Value |
| **TC_ACC_09** | Database constraint | Verify soft deleted account references retain in ledger. | 1. User has HDFC Bank account with transactions logged. | 1. Delete HDFC Bank account.<br>2. Open Transactions Ledger list `/transactions`. | 1. Past transactions logged under HDFC Bank are still listed.<br>2. Account Column displays name as: `"HDFC Bank (Deleted)"` to preserve historical balances. | Positive |
| **TC_ACC_10** | Accounts Popup | Verify ESC key exit and outside click handling on Add Account drawer. | 1. Click "+ Add Account" to open drawer. | 1. Type `SBI` in name.<br>2. Click outside the drawer or press ESC key. | 1. Unsaved changes warning modal appears: `"Discard unsaved account changes?"`.<br>2. Drawer does not close immediately without confirmation. | UI/UX |
| **TC_ACC_11** | Accounts Popup | Verify dynamic form fields based on Account Type in popup. | 1. Open Add Account drawer. | 1. Change Account Type to `CASH`.<br>2. Change Account Type to `CREDIT_CARD`. | 1. `CASH` shows only Name and Balance.<br>2. `CREDIT_CARD` dynamically reveals Limit, Statement Day, and Due Day fields. | UI/UX |
| **TC_ACC_12** | Accounts Popup | Verify validation focus shifting on submit. | 1. Open Add Account drawer. | 1. Leave mandatory fields blank.<br>2. Click Save. | 1. Focus automatically shifts to the first empty mandatory input field (e.g., Name).<br>2. Screen reader announces validation error. | UI/UX |

---

### 3.6 Asset Management Module

This suite verifies asset acquisition, associated double-entry ledger impacts, portfolio valuation updates, and depreciation metrics.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_AST_01** | Assets Tracker `/assets` | Verify asset acquisition with automatic double-entry transaction creation. | 1. HDFC Bank account has `₹1,50,000` balance. | 1. Navigate to `/assets`. Click "Acquire New Asset".<br>2. Name: `Gold Coin`, Purchase Price: `100000`, Associated Account: `HDFC Bank`.<br>3. Check: `"Deduct purchase price from associated account ledger"`. Click Save. | 1. Asset entry listed under assets showing Value: `₹1,00,000`.<br>2. HDFC Bank balance drops to `₹50,000`.<br>3. Expense transaction for `₹1,00,000` is automatically recorded in ledger. | Positive |
| **TC_AST_02** | Assets Tracker `/assets` | Verify asset revaluation updates portfolio values. | 1. User has `Gold Coin` asset with Purchase Price `₹1,00,000`. | 1. Click "Update Valuation" on `Gold Coin` row.<br>2. Input Current Value: `120000` and submit. | 1. Net worth metric recalculates immediately.<br>2. Row displays unrealized gain: `+₹20,000.00 (+20.00%)`. | Positive |
| **TC_AST_03** | Assets Tracker `/assets` | Verify asset depreciation revaluation. | 1. User has `Vehicle` asset current value ₹5,00,000. | 1. Select Update Valuation.<br>2. Input value: `450000` and save. | 1. Net Worth drops by ₹50,000.<br>2. Unrealized status updates to: `-₹50,000.00 (-10.00%)` in red text. | Positive |
| **TC_AST_04** | Asset Popups | Verify Acquire Asset popup dynamic toggle behavior. | 1. Click "Acquire New Asset". | 1. Check and uncheck `"Deduct purchase price from associated account ledger"`. | 1. When checked, the "Associated Account" dropdown becomes mandatory and outlined in red if empty.<br>2. When unchecked, the dropdown is disabled or hidden. | UI/UX |
| **TC_AST_05** | Asset Popups | Verify Update Valuation popup calculation preview. | 1. User has `Gold Coin` at `₹1,00,000`. | 1. Click "Update Valuation".<br>2. Enter Current Value: `120000` but do NOT save. | 1. A small preview text appears below input: `"Estimated Gain: +₹20,000 (+20%)"`. | UI/UX |
| **TC_AST_06** | Asset Popups | Verify cancellation of Asset Popup does not reset parent state. | 1. Click "Acquire New Asset" and fill partial details. | 1. Click "Cancel".<br>2. Re-open popup. | 1. Parent page state remains unchanged.<br>2. Re-opening popup shows blank/default fields (form state is cleared). | UI/UX |

---

### 3.7 Transaction Ledger Module

This suite verifies transaction validations, inter-account transfers balance updates, float division precision, search escapes, and invoice attachment limits.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_TXN_01** | Transactions `/transactions` | Verify validation on zero/negative transaction amounts. | 1. Access to "Add Transaction" slide-over drawer. | 1. Open Expense Form Tab.<br>2. Fill Title, select Account, select Category.<br>3. Enter `0` in Amount (or `-50`). Click Submit. | 1. Submission blocked.<br>2. Error text displayed under amount: `"Amount must be a positive number greater than zero."` | Negative |
| **TC_TXN_02** | Transactions `/transactions` | Verify inter-account transfer validation constraints. | 1. User has `HDFC Bank` and `Cash Wallet` accounts active. | 1. Open Transfer Form Tab.<br>2. Title: `ATM Withdrawal`, Amount: `5000`.<br>3. Source (From): `HDFC Bank`, Target (To): `HDFC Bank` (same account).<br>4. Click Submit. | 1. Submission blocked.<br>2. Error text displays: `"Source and Target accounts for transfers cannot be the same."` | Negative |
| **TC_TXN_03** | Transactions `/transactions` | Verify double-entry balance adjustment after a transfer. | 1. Balance: HDFC = ₹50,000, Cash = ₹5,000. | 1. Open Transfer Tab.<br>2. Amount: `5000`, From: `HDFC Bank`, To: `Cash Wallet`. Click Submit. | 1. HDFC balance updates to `₹45,000`.<br>2. Cash Wallet balance updates to `₹10,000`.<br>3. Ledger creates transfer log. Net worth remains unchanged. | Positive |
| **TC_TXN_04** | Transactions `/transactions` | Verify multi-parameter query filtering in the ledger view. | 1. Ledger has multiple items under different categories/tags. | 1. Type tag `#medical` in search bar.<br>2. Select Account filter: `HDFC Bank`.<br>3. Select Category: `Healthcare`. | 1. Table rows automatically refresh.<br>2. Only transactions matching both tag `#medical`, account `HDFC Bank`, and category `Healthcare` are displayed. | Positive |
| **TC_TXN_05** | Transactions `/transactions` | Verify double-click submission throttling on forms. | 1. Open Add Transaction drawer. | 1. Enter valid details.<br>2. Double-click the "Submit Transaction" button rapidly. | 1. System registers and processes only a single transaction.<br>2. Save button enters disabled state immediately upon first click, preventing duplicate balance debits. | UI/UX |
| **TC_TXN_06** | Transactions `/transactions` | Verify floating-point balance calculations. | 1. Wallet Cash balance is ₹10.00. | 1. Log three consecutive cash expenses of `₹3.33` each. | 1. Remaining balance updates to exact `₹0.01` (10 - 3.33 * 3).<br>2. Check that no floating point drift (e.g. `0.0099999999` binary error) is visible in user display. | Boundary Value |
| **TC_TXN_07** | Transactions `/transactions` | Verify security escape filters on search queries. | 1. User ledger populated. | 1. In search bar, enter characters: `%' OR '1'='1` or `%_` or `'`. | 1. Query treats search parameters as exact strings.<br>2. DB does not execute injection code or dump entire transaction index. | Negative |
| **TC_TXN_08** | Transactions `/transactions` | Verify invoice upload validation bounds. | 1. Open Add Transaction drawer. | 1. Try uploading file size `25MB` (limit: 5MB).<br>2. Try uploading a text file `.txt` (required: `.jpg`, `.png`, `.pdf`). | 1. Upload blocks immediately.<br>2. Red banner message shows details: `"File size exceeds 5MB limit"` or `"Unsupported file format."` | Negative |

---

### 3.8 Transaction Popup Module

This suite verifies form default value initializations, mandatory field validation indicators, dynamic INCOME/EXPENSE/TRANSFER layout switching, numerical validation limits, file upload previews, note tag autocompletions, dirty-form escape warnings, and state restorations in Edit mode.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_TXNP_01** | Transaction Drawer | Verify form default value initialization. | 1. User has a default source account set to `ICICI Savings`. | 1. Click the floating `+ Add` button -> Select `Add Expense`. | 1. Transaction Popup Drawer slides open.<br>2. Type defaults to `EXPENSE` tab.<br>3. Date field shows current local date.<br>4. Source Account dropdown is pre-selected to `ICICI Savings`. | Positive |
| **TC_TXNP_02** | Transaction Drawer | Verify validation constraints on empty submit. | 1. Transaction drawer open. | 1. Leave Title and Amount fields blank.<br>2. Click "Save Transaction". | 1. Submission is blocked.<br>2. Title and Amount fields display red validation text: `"Title is required"` and `"Amount must be a positive number"`. | Negative |
| **TC_TXNP_03** | Transaction Drawer | Verify dynamic field layouts based on Type selection. | 1. Transaction drawer open. | 1. Click `INCOME` tab. Observe fields.<br>2. Click `EXPENSE` tab. Observe fields.<br>3. Click `TRANSFER` tab. Observe fields. | 1. INCOME/EXPENSE shows Source Account and Category pickers.<br>2. TRANSFER hides Category picker and displays a mandatory Target Account dropdown. | UI/UX |
| **TC_TXNP_04** | Transaction Drawer | Verify validation boundaries on Amount input. | 1. Transaction drawer open. | 1. Enter `abc` in Amount. Click Save.<br>2. Enter `0` in Amount. Click Save.<br>3. Enter `-15.50` in Amount. Click Save. | 1. All attempts block submission.<br>2. Amount input field outlines in red.<br>3. Validation banner says: `"Please enter a positive numeric value greater than zero."` | Boundary Value |
| **TC_TXNP_05** | Transaction Drawer | Verify Category taxonomy drop-down list indentation. | 1. Parent `TRANSPORT` has subcategory `Cabs`. | 1. Click Category drop-down menu inside the drawer. | 1. Subcategory `Cabs` is listed directly below `TRANSPORT` and is visually indented to show hierarchy.<br>2. Selecting `Cabs` populates category value correctly. | UI/UX |
| **TC_TXNP_06** | Transaction Drawer | Verify invoice attachment file upload and thumbnail preview. | 1. Receipt file `receipt.jpg` (2MB) is on device. | 1. Drag and drop `receipt.jpg` into the attachment block.<br>2. Observe thumbnail card.<br>3. Click small "x" on thumbnail. | 1. File uploads successfully showing progress ring, then renders a thumbnail preview of the image.<br>2. Clicking "x" removes the image from upload buffer. | Positive |
| **TC_TXNP_07** | Transaction Drawer | Verify tag autocomplete trigger in Notes. | 1. User has logged tags like `#rent` and `#food` in past transactions. | 1. Click Notes field.<br>2. Type `#` and pause. | 1. Autocomplete dropdown list appears showing `#rent` and `#food`.<br>2. Clicking `#rent` inserts it into the note. | UI/UX |
| **TC_TXNP_08** | Transaction Drawer | Verify unsaved changes discard confirmation warning. | 1. Open drawer and enter "Groceries" in Title. | 1. Click outside the drawer overlay.<br>2. Press `Esc` key on keyboard. | 1. Drawer does not close immediately.<br>2. Browser warning dialog prompts: `"Discard unsaved transaction changes?"` with choices `Discard` or `Keep Editing`. | Boundary Value |
| **TC_TXNP_09** | Transaction Drawer | Verify transaction Edit mode state restoration. | 1. An existing transaction "Uber Ride" for ₹350 exists. | 1. Locate "Uber Ride" row in transaction ledger.<br>2. Click Edit icon. | 1. Transaction Drawer slides open.<br>2. Title pre-populates as `"Uber Ride"`, Amount as `350`, Category as `Transport`.<br>3. Save button displays `"Update Transaction"`. | Positive |

---

### 3.9 Category Taxonomy Module

This suite verifies parent/subcategory relationships, Pro plan limit exemptions, and cascade deletions behaviors.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_CAT_01** | Categories `/categories` | Verify nested subcategory registration. | 1. Parent category `TRANSPORT` exists. Basic tier limits do not block. | 1. Click "+" (Add Subcategory) inline on the `TRANSPORT` parent row.<br>2. Name: `Cab Rides`, Icon: Car.<br>2. Click Save. | 1. Subcategory `Cab Rides` is nested under `TRANSPORT`.<br>2. Hierarchy can expand/collapse. Subcategory becomes selectable in the transaction form categories dropdown. | Positive |
| **TC_CAT_02** | Categories `/categories` | Verify Basic plan limit blocks creation of nested subcategories. | 1. User plan is `basic`. | 1. Click "+" on a parent category row to add subcategory. | 1. Action is blocked.<br>2. System displays a plan restriction popup prompting the user to upgrade to Pro. | Boundary Value |
| **TC_CAT_03** | Categories `/categories` | Verify parent category deletion routing. | 1. Parent `TRANSPORT` has subcategory `Cab Rides`. | 1. Delete parent category `TRANSPORT`.<br>2. Open database categories table or check subcategories list. | 1. Subcategory `Cab Rides` parentId updates to `NULL` (`ON DELETE SET NULL` cascade).<br>2. Subcategory is now listed as a standalone flat category, preventing orphan query errors. | Positive |
| **TC_CAT_04** | Category Popups | Verify Icon Picker search filtering in Add Category popup. | 1. Click "New Category" to open popup. | 1. Click on the Icon selection button.<br>2. Type `car` in the search box. | 1. Icon list filters dynamically to show car-related icons.<br>2. Selecting an icon updates the preview circle. | UI/UX |
| **TC_CAT_05** | Category Popups | Verify duplicate category name rejection in popup. | 1. Category `Food` already exists. | 1. Open "New Category" popup.<br>2. Enter `Food` and click Save. | 1. Submission blocked.<br>2. Error text: `"A category with this name already exists."` | Negative |
| **TC_CAT_06** | Category Popups | Verify Edit Category popup preserves parent association. | 1. `Cab Rides` is a subcategory of `TRANSPORT`. | 1. Click Edit on `Cab Rides`.<br>2. Change name to `Taxi` and save. | 1. Name updates to `Taxi`.<br>2. It remains nested under `TRANSPORT` (parent association is untouched). | Positive |

---

### 3.10 Budget Ceilings Module

This suite checks budget thresholds (80% alerts), roll-overs, overlapping scopes, and limit warnings.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_BUDG_01** | Budgets `/budget` | Verify creation of category budget with warning thresholds. | 1. Category `Food & Dining` exists. | 1. Navigate to `/budget` -> Click "New Budget".<br>2. Category: `Food & Dining`, Monthly Limit: `10000`, Warning Threshold: `80%`. Enable Rollover: Checked.<br>3. Save. | 1. Budget Card appears showing spent bar: `₹0 / ₹10,000`.<br>2. Visual remaining balance text shows `Remaining: ₹10,000`. | Positive |
| **TC_BUDG_02** | Transactions `/transactions` | Verify budget threshold orange alert triggers upon crossing boundary. | 1. Budget for `Food & Dining` set to limit ₹10,000, threshold 80% (₹8,000). Current spent is ₹7,500. | 1. Open Add Transaction drawer.<br>2. Log an expense under `Food & Dining` for `₹600` (brings total to ₹8,100, which is > 80%). | 1. Toast notification pops: `"Warning: You have used 81% of your Food & Dining budget."`<br>2. In `/budget`, the progress bar color updates from yellow to orange. | Boundary Value |
| **TC_BUDG_03** | Budgets `/budget` | Verify monthly rollover calculations are applied correctly. | 1. June Budget limit: ₹5,000. Spent: ₹3,000. Rollover enabled.<br>2. Current calendar date transitions to July 1st. | 1. Open `/budget` page in July.<br>2. View the new monthly cap for the budget category. | 1. July Budget limit shows: `₹7,000` (₹5,000 base + ₹2,000 rollover buffer).<br>2. Threshold calculations now calculate against new ₹7,000 ceiling. | Positive |
| **TC_BUDG_04** | Budgets `/budget` | Verify budget period boundary transactions constraints. | 1. Monthly budget for `Food` is configured. | 1. Log an expense at 23:59:50 on June 30th.<br>2. Log another expense at 00:00:10 on July 1st. | 1. The June 30th expense is deducted from the June budget period balance.<br>2. The July 1st expense is deducted from the July budget period balance, showing period isolation. | Boundary Value |
| **TC_BUDG_05** | Budgets `/budget` | Verify dynamic budget warning threshold modifications. | 1. Food budget limit: ₹10,000. Spent: ₹6,500. Threshold: 80%. | 1. Edit the budget threshold setting from 80% to 50% (₹5,000). Click Save. | 1. System immediately triggers the budget breach notification (as 65% spent > 50% threshold).<br>2. Budget progress bar transitions to orange. | Positive |
| **TC_BUDG_06** | Budgets `/budget` | Verify overlapping parent & subcategory budget deductions. | 1. Parent budget: `TRANSPORT` (Limit ₹5,000).<br>2. Sub-budget: `Cab Rides` (Limit ₹2,000). | 1. Log an expense under subcategory `Cab Rides` for `₹500`. | 1. Spent amount in sub-budget `Cab Rides` increases by ₹500.<br>2. Spent amount in parent budget `TRANSPORT` automatically updates to show +₹500. | Positive |
| **TC_BUDG_07** | Budget Popups | Verify threshold slider dynamic color change in popup. | 1. Click "New Budget". | 1. Slide the "Warning Threshold" slider from 50% to 90%. | 1. Slider thumb and track color changes from yellow (50%) to orange (80%) to red (90%).<br>2. Percentage label updates in real-time. | UI/UX |
| **TC_BUDG_08** | Budget Popups | Verify Category dropdown search functionality in popup. | 1. Click "New Budget". | 1. Open Category dropdown.<br>2. Type `Foo` in search box within dropdown. | 1. Dropdown options filter instantly to show only `Food & Dining` and its subcategories. | UI/UX |
| **TC_BUDG_09** | Budget Popups | Verify rollover checkbox toggle tooltip description. | 1. Click "New Budget". | 1. Hover mouse over the "i" (info) icon next to "Enable Rollover". | 1. Tooltip appears: `"Unspent budget amount will be added to next month's limit."` | UI/UX |

---

### 3.11 Recurring Schedules Module

This suite verifies "Add Recurring Schedule" popup form inputs, dynamic fields validation, start date calculations, frequency progression, status toggle configuration changes, soft deletions, and plan limitations.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_SCH_01** | Recurring `/recurring` | Verify "Add Recurring Schedule" popup UI validation constraints on empty save. | 1. User is on `/recurring` page. | 1. Click "New Recurring Schedule" button.<br>2. Leave all fields empty.<br>3. Click "Save Schedule". | 1. Form submission is blocked.<br>2. Validation errors display under Title, Amount, and Source Account fields.<br>3. Input fields are outlined in red. | Negative |
| **TC_SCH_02** | Recurring `/recurring` | Verify dynamic visibility of Target Account field based on transaction Type selection. | 1. Open "Add Recurring Schedule" popup drawer. | 1. Toggle Type field between `INCOME`, `EXPENSE`, and `TRANSFER`. | 1. If Type is `INCOME` or `EXPENSE`, the Target Account (To Account) dropdown field is hidden.<br>2. If Type is `TRANSFER`, the Target Account dropdown field becomes visible and is marked as mandatory. | UI/UX |
| **TC_SCH_03** | Recurring `/recurring` | Verify Start Date boundary limit validation in Add popup. | 1. Open "Add Recurring Schedule" popup drawer. | 1. Enter details.<br>2. In Start Date calendar picker, select a date 2 days in the past.<br>3. Click Save. | 1. Form validation error occurs.<br>2. Validation label displays: `"Start Date cannot be in the past."`<br>3. Submission is blocked. | Boundary Value |
| **TC_SCH_04** | Recurring `/recurring` | Verify Start Date auto-calculates Initial Next Run Date. | 1. Open "Add Recurring Schedule" popup drawer. | 1. Input Title, Amount: `5000`. Set Type: `EXPENSE`, Frequency: `Monthly`.<br>2. Select Start Date: `2026-07-15`. | 1. Next Due Date field is auto-calculated and displays: `2026-07-15` (matching Start Date for initial execution). | Positive |
| **TC_SCH_05** | Recurring `/recurring` | Verify Transfer type account duplication constraints. | 1. Open "Add Recurring Schedule" popup drawer. | 1. Select Type: `TRANSFER`.<br>2. Select Source Account: `HDFC Bank`. Select Target Account: `HDFC Bank` (same).<br>3. Click Save. | 1. Form blocks submission.<br>2. Error text: `"Source and Destination accounts cannot be the same."` | Negative |
| **TC_SCH_06** | Recurring `/recurring` | Verify end-of-month monthly schedule progression on leap years and short months. | 1. Set up a Monthly recurring schedule. | 1. Set Start Date: `2024-01-31`. Set Frequency: `MONTHLY`. Save.<br>2. Simulate consecutive execution cycles (run cron background worker). | 1. Initial next run is `2024-01-31`.<br>2. Next run progresses to `2024-02-29` (leap year end of month).<br>3. Next run progresses to `2024-03-31` then `2024-04-30`, adjusting correctly to month boundaries. | Boundary Value |
| **TC_SCH_07** | Recurring `/recurring` | Verify editing schedule amount does not alter past ledger logs. | 1. Monthly schedule `Gym` executed 3 times in past at ₹1,000. | 1. Click Edit on `Gym` schedule.<br>2. Change Amount to `1200`. Save.<br>3. Open Transaction Ledger `/transactions`. | 1. Past 3 transactions logged in history retain amount `₹1,000.00`.<br>2. Future execution cycles log new amount `₹1,200.00`. | Positive |
| **TC_SCH_08** | Recurring `/recurring` | Verify dynamic status toggle (Enable/Disable). | 1. User has active recurring schedule. | 1. Click the status toggle switch `Active` to `Inactive` on schedule card.<br>2. Advance system clock past next due date and trigger cron. | 1. Toggle switch visual state changes to greyed out.<br>2. Cron job ignores the schedule.<br>3. No ledger transaction is created. Status field in DB is set to `0`. | Positive |
| **TC_SCH_09** | Recurring `/recurring` | Verify soft delete logic on recurring templates. | 1. Active schedule `Electricity` exists. | 1. Click Delete button on schedule card.<br>2. Confirm deletion. | 1. Schedule is removed from `/recurring` listings.<br>2. DB updates `isDeleted = 1`. All past transactions in ledger keep reference to template ID, showing label as `"Electricity (Deleted)"`. | Positive |
| **TC_SCH_10** | Recurring `/recurring` | Verify Basic Plan limit blocks automated schedulers. | 1. User is on Basic tier plan. | 1. Navigate to `/recurring`. | 1. Creation interface is locked out or greyed out.<br>2. Click "+ New Recurring Schedule" triggers upgrade alert modal: `"Upgrade to Pro to enable automated recurring schedulers."` | Boundary Value |
| **TC_SCH_11** | Recurring `/recurring` | Verify UI focus, scroll, and ESC key exit on Add popup. | 1. Open "Add Recurring Schedule" popup. | 1. Press Tab key to check field focus outlines.<br>2. Scroll down form inputs on mobile resolution.<br>3. Press the `Esc` key on keyboard. | 1. Custom focus rings outline active inputs clearly.<br>2. Form scrolls within drawer limits without overflowing screen bounds.<br>3. Pressing `Esc` closes the drawer safely, prompting confirmation if fields are dirty. | UI/UX |

---

### 3.12 Recurring Payments Execution Module

This suite verifies automated background cron task runs, timezone catch-ups, and user-initiated approval alerts (Execute, Skip, Snooze operations).

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_REC_01** | Background Server | Verify background cron automated transaction execution (Auto-Execute). | 1. A schedule for `Netflix` (₹649) has `nextDueDate` set to current time. Execution Type: `auto`. | 1. Trigger background cron execution.<br>2. Check ledger and source account balance. | 1. Ledger automatically inserts a new transaction with title `Netflix`, linked to the `recurringId`.<br>2. Source account balance decreases by ₹649.<br>3. `nextDueDate` in DB updates to next month, and `lastProcessedAt` is stamped with execution time. | Positive |
| **TC_REC_02** | Background Server | Verify missed execution catch-up routine after server downtime. | 1. User has an active recurring schedule with next due date set in the past (e.g. yesterday while server was down). | 1. Start the monolith application server.<br>2. Wait for the initial catch-up cron worker boot loop. | 1. Cron worker detects a past due date (`nextDueDate <= CURRENT_TIMESTAMP`).<br>2. Worker executes the transaction, logs to ledger, and increments `nextDueDate` to the correct next scheduled cycle. | Positive |
| **TC_REC_03** | Dashboard / Global | Verify manual execution notification toast and modal trigger (Manual Approval). | 1. Recurring template `Rent` set to execution type: `manual`. Next run date is reached. | 1. Login and load `/dashboard`. | 1. Toast notification/bell badge displays alert: `"Recurring schedule [Rent] is due. [Review & Execute]"`.<br>2. Click action button on notification. | 1. Slide-over drawer pops open, displaying pre-filled transaction parameters for `Rent` with options: `Execute`, `Skip`, `Snooze`. | UI/UX |
| **TC_REC_04** | Dashboard / Global | Verify manual recurring "Execute" action. | 1. Manual recurring confirmation popup is open. | 1. Click "Execute" button. | 1. Transaction is logged in ledger.<br>2. Source account debits immediately.<br>3. Next run date increments by frequency period. Drawer closes. | Positive |
| **TC_REC_05** | Dashboard / Global | Verify manual recurring "Skip" action. | 1. Manual recurring confirmation popup is open. | 1. Click "Skip" button. | 1. No transaction is recorded in ledger.<br>2. Account balances remain unchanged.<br>3. `nextDueDate` increments by frequency period. Drawer closes. | Positive |
| **TC_REC_06** | Dashboard / Global | Verify manual recurring "Snooze" action. | 1. Manual recurring confirmation popup is open. | 1. Click "Snooze" button. | 1. No transaction is recorded in ledger.<br>2. `nextDueDate` is rescheduled to exactly +24 hours from current time.<br>3. Prompt closes, and alert re-appears tomorrow. | Positive |

---

### 3.13 Settings Page Module

This suite verifies profile detail modifications, dynamic theme and accent color variables updates, base currency transitions, custom date formats and decimal rounding configurations, tax-year boundary shifts, password change compliance, and S3 backup data exports.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_SET_01** | Settings `/settings` | Verify update of profile details. | 1. User is logged in. | 1. Change First Name to `Jane`, Last Name to `Smith`. Change Email to `jane.smith@email.com`. Click "Save Profile". | 1. Green toast shows `"Profile details updated successfully."`<br>2. Email change verification banner triggers.<br>3. DB updates `users` table fields. | Positive |
| **TC_SET_02** | Settings `/settings` | Verify theme and accent color transitions. | 1. User is on Settings. | 1. Toggle Theme setting from `'dark'` to `'light'`. Select Accent Color as `emerald`. | 1. App background instantly shifts from obsidian/dark Slate to clean white/grey Slate.<br>2. Active indicators and button highlights change to emerald green.<br>3. Settings saved to `settings` table. | UI/UX |
| **TC_SET_03** | Settings `/settings` | Verify base currency conversion updates. | 1. User base currency is `INR` (all dashboard widgets show `₹`). | 1. Change Currency setting from `INR` to `USD`. Click Save. | 1. Throughout the SPA, all currency signs update to `$`.<br>2. Numeric amounts automatically recalculate based on currency rates.<br>3. `currency` field in DB settings table updates. | Positive |
| **TC_SET_04** | Settings `/settings` | Verify custom date formatting and decimal rounding. | 1. Default settings. | 1. Change Date Format to `YYYY-MM-DD`. Change Decimal Places count to `0`. Click Save. | 1. All transaction list rows show dates formatted as `2026-06-05`.<br>2. All balance charts and transaction amounts round to the nearest whole integer (no decimals shown). | Positive |
| **TC_SET_05** | Settings `/settings` | Verify tax/fiscal year alignment changes. | 1. Default fiscal year `'APR-MAR'`. | 1. Change Fiscal Year setting from `'APR-MAR'` to `'JAN-DEC'`. Click Save. | 1. Budget period allocations dynamically align with calendar year parameters (e.g. budget resetting Jan 1st).<br>2. Tax reports adjust boundaries. | Positive |
| **TC_SET_06** | Settings `/settings` | Verify password reset and update security flow. | 1. Access to Settings screen password section. | 1. Enter incorrect Current Password.<br>2. Try submitting new password `weak` (too short).<br>3. Try submitting valid passwords that do not match. | 1. Standard errors show up instantly: current password incorrect, password strength weak, passwords do not match.<br>2. Submit remains blocked. | Negative |
| **TC_SET_07** | Settings `/settings` | Verify request data export compliance flow. | 1. User is active. | 1. Navigate to Settings -> Privacy section.<br>2. Click "Export Personal Data" button. | 1. API triggers background compilation.<br>2. Banner displays: `"Data compiled! Download starting..."`<br>3. A `.zip` package containing CSV files of all user transactions and settings is downloaded. | Positive |
| **TC_SET_08** | Settings Popups | Verify Password Change Modal validation. | 1. Click "Change Password" to open modal. | 1. Enter `current` password.<br>2. Enter `new1` and `new2` (mismatched) in New Password fields. Click Submit. | 1. Form submission blocked.<br>2. Error text: `"Passwords do not match."` | Negative |
| **TC_SET_09** | Settings Popups | Verify Export Data Confirmation modal. | 1. Click "Export Personal Data". | 1. A confirmation modal appears.<br>2. Check the `"Include deleted data"` box and click Confirm. | 1. Background task begins.<br>2. Modal closes and triggers toast: `"Export initiated. You will receive an email."` | UI/UX |

---

### 3.14 Debt & Loan Management Module

This suite verifies counterparties balances, simple interests, prepayment boundaries, repayment histories, and decimals math.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_LOAN_01** | Loans `/loans` | Verify peer-to-peer contact registration and lending recording. | 1. HDFC Bank balance is ₹50,000. | 1. Select P2P tab. Click "New Contact". Register contact `Rahul (Friend)`.<br>2. Click "+ Record Debt" -> Contact: `Rahul`, Type: `LENT`, Amount: `10000`, Source: `HDFC Bank`. Click Save. | 1. Rahul's card shows net balance due: `+₹10,000.00` (green text).<br>2. HDFC Bank balance falls to `₹40,000.00`. | Positive |
| **TC_LOAN_02** | Loans `/loans` | Verify P2P settlement updates contact balance and ledger. | 1. Rahul owes the user `+₹10,000.00`. | 1. Select Rahul from contact list.<br>2. Click "Settle Up" button.<br>3. Input Repayment: `4000`, Target Account: `HDFC Bank`. Save. | 1. Rahul's net balance updates to `+₹6,000.00`.<br>2. HDFC Bank balance rises to `₹44,000.00`. | Positive |
| **TC_LOAN_03** | Loans `/loans` | Verify bank loan creation and amortization schedule table generation. | 1. User opens Bank Loans Tab. | 1. Click "Add Loan".<br>2. Name: `SBI Car Loan`, Principal: `600000`, Interest: `9%`, Tenure: `36` months. Start: `2026-06-05`. Save. | 1. Amortization schedule generates exactly 36 lines.<br>2. Installment #1 lists: EMI = `₹19,080`, Interest = `₹4,500`, Principal = `₹14,580`, Remaining = `₹5,85,420`. | Positive |
| **TC_LOAN_04** | Loans `/loans` | Verify prepayment simulator calculations and tenure impact display. | 1. SBI Car Loan (above) details sidebar is open. | 1. Locate "Simulate Prepayment" panel.<br>2. Enter prepayment amount: `50000` via slider or input. | 1. Outputs text immediately: `"Prepaying ₹50,000 this month will reduce your remaining tenure from 36 to 29 months and save ₹14,200 in interest."`<br>2. Simulated rows highlight differences dynamically. | Boundary Value |
| **TC_LOAN_05** | Loans `/loans` | Verify execution of prepayment recalculates amortization table. | 1. Loan is active. HDFC Bank has ₹1,20,000 balance. | 1. Click "Execute Prepayment" button.<br>2. Input Amount: `100000`, Account: `HDFC Bank`. Click Save. | 1. Outstanding loan principal drops by ₹1,00,000.<br>2. Amortization schedule updates. Tenure shrinks from 36 to 29 months.<br>3. HDFC Bank balance drops by ₹1,00,000. | Positive |
| **TC_LOAN_06** | Loans `/loans` | Verify marking standard loan EMI installment as paid. | 1. HDFC Bank balance: ₹50,000. Next EMI due: ₹19,080. | 1. Click "Mark Paid" next to Installment #1 row.<br>2. Select account `HDFC Bank` and confirm payment. | 1. Installment status badge transitions from `PENDING` to `PAID` (green).<br>2. HDFC Bank balance drops by `₹19,080`. | Positive |
| **TC_LOAN_07** | Loans `/loans` | Verify P2P Simple Interest accumulation calculation. | 1. Active contact registry. | 1. Record Debt: Contact: `Rahul`, Amount: `10000`, Interest Rate: `10%` simple interest, Due: `12` months (Date: June 2026 to June 2027). | 1. On due date, system calculates net outstanding amount as: `₹11,000.00` (₹10k principal + ₹1k interest).<br>2. UI updates Rahul's balance profile card with accumulated interest tags. | Positive |
| **TC_LOAN_08** | Loans `/loans` | Verify loan prepayment maximum boundaries. | 1. Active loan. Remaining principal is ₹1,40,000. | 1. In Prepayment input field, enter value: `150000` (exceeds balance). Click Submit. | 1. Prepayment blocks.<br>2. Error message displays: `"Prepayment amount cannot exceed outstanding loan balance."` | Boundary Value |
| **TC_LOAN_09** | Transactions `/transactions` | Verify balance restoration upon deletion of loan repayment log. | 1. User paid installment #1 (₹19,080) from HDFC Bank (balance ₹30,920). | 1. Go to Transaction Ledger page.<br>2. Delete the logged repayment transaction. | 1. HDFC Bank balance restores back to `₹50,000.00`.<br>2. Installment #1 status badge resets back to `PENDING` (yellow). | Positive |
| **TC_LOAN_10** | Loans `/loans` | Verify counterparty contact unique name check. | 1. Friend `Rahul Sharma` is already registered. | 1. Try registering a new contact with name: `Rahul Sharma`. | 1. Form validation rejects.<br>2. Error text: `"Contact name must be unique."` | Negative |
| **TC_LOAN_11** | Loans `/loans` | Verify precision sum match in amortization schedule. | 1. Loan principal set to ₹3,50,000. | 1. View amortization breakdown panel.<br>2. Sum the individual Principal Component columns for all installments. | 1. Sum total matches principal `₹3,50,000.00` exactly.<br>2. No fraction values (e.g. ₹0.02 delta) remain due to float rounding. | Positive |
| **TC_LOAN_12** | Loan Popups | Verify Add Loan popup field dependency and clear state. | 1. Click "Add Loan". | 1. Enter Principal `100000`, Interest `10`, Tenure `12`.<br>2. Click "Clear Form". | 1. All fields reset to defaults.<br>2. The live amortization preview chart disappears. | UI/UX |
| **TC_LOAN_13** | Loan Popups | Verify Record Debt popup character limits. | 1. Click "+ Record Debt". | 1. Try pasting a 500-character string into the "Notes" textarea. | 1. Input is truncated at 250 characters.<br>2. Character counter below textarea displays `250/250` in red. | Boundary Value |
| **TC_LOAN_14** | Loan Popups | Verify Prepayment popup confirmation modal. | 1. Loan is active. Click "Execute Prepayment". | 1. Fill details and click "Submit Prepayment". | 1. A secondary confirmation popup appears: `"Are you sure you want to execute this prepayment of ₹X? This will irreversibly update the amortization schedule."`<br>2. Requires explicit "Confirm" click. | UI/UX |
| **TC_LOAN_15** | Loan Popups | Verify Settle Up popup auto-fill for full settlement. | 1. Rahul owes `₹10,000`. Click "Settle Up". | 1. Check the `"Settle Full Amount"` checkbox. | 1. The Repayment Amount field is instantly populated with `10000` and becomes read-only. | UI/UX |

---

### 3.15 AI Architect Diagnostics Module

This suite checks radial dials, monospaced typewriter behaviors, and diagnostic recommendations triggers.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_AI_01** | AI diagnostics `/analysis` | Verify health score radial dial color changes. | 1. CC debt penalty reduces score. | 1. View radial dial when Health Score is calculated at `85` (No CC debt).<br>2. Record an expense that triggers high CC debt, driving score down to `65`. View page.<br>3. Record more liabilities, driving score to `42`. View page. | 1. Score 85 displays radial track in Emerald Green/Mint.<br>2. Score 65 displays radial track in Yellow/Amber.<br>3. Score 42 displays radial track in Crimson Red. | UI/UX |
| **TC_AI_02** | AI diagnostics `/analysis` | Verify terminal console logs and advisory feed lists. | 1. Financial data populated. | 1. Navigate to `/analysis` and click "Run Diagnostics" refresh icon. | 1. Terminal window clears and executes typewriter animation printing log messages.<br>2. Recommendations card list updates below the terminal dashboard. | UI/UX |
| **TC_AI_03** | AI diagnostics `/analysis` | Verify recommendation execution launches pre-filled modal. | 1. Advisory lists: `"Pay off Apex Visa with ₹40,000 from Savings Account..."`. | 1. Click "Execute Recommendation" action button inside that advisory card. | 1. Slide-over transaction drawer opens automatically.<br>2. Form pre-filled: Type = `Transfer`, From = `Savings Account`, To = `Apex Visa`, Amount = `40000`. | Positive |
| **TC_AI_04** | AI diagnostics `/analysis` | Verify typewriter log console automatic scroll to bottom. | 1. Diagnostic run executes a long stream of audit texts (> 50 lines). | 1. Click "Run Diagnostics" refresh.<br>2. Observe console window. | 1. Monospaced log lines scroll upward sequentially as printed.<br>2. Console viewport window automatically keeps scrolled to the bottom line dynamically. | UI/UX |
| **TC_AI_05** | AI diagnostics `/analysis` | Verify throttle locks on audit refresh commands. | 1. Diagnostics page open. | 1. Click "Run Diagnostics" refresh button.<br>2. Click it again repeatedly while typewriter animation is running. | 1. Subsequent clicks are ignored.<br>2. Refresh icon spins continuously during processing and locks out user actions until audit completes. | Boundary Value |
| **TC_AI_06** | AI diagnostics `/analysis` | Verify recommendations trigger on leverage ratio changes. | 1. Assets: ₹10,00,000. Liabilities: ₹0 (Score 100). | 1. Add loan liability of ₹9,00,000 (Leverage Ratio climbs to 0.90x).<br>2. Open `/analysis` tab. | 1. Health Score decreases.<br>2. Advisory card feed displays high leverage warnings: `"Your Leverage ratio is 0.90x. High risk. Prioritize loan prepayments."` | Positive |

---

### 3.16 Report Generation & Premium Upgrade Module

This suite verifies exports, file size dropouts, and plan upgrade status changes.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_REP_01** | Reports `/reports` | Verify PDF report generation and download trigger. | 1. User has transaction history. | 1. Select Period: `Last Quarter`, Export Format: `PDF Document`.<br>2. Click "Generate Export". | 1. Button changes to loading spinner: `"Compiling Financial Data..."`.<br>2. Browser triggers download of file containing summary cover card and categorized transactions ledger. | Positive |
| **TC_REP_02** | Settings `/settings` | Verify manual payment screenshot upload during Pro upgrade request. | 1. User is on Basic tier plan. | 1. Navigate to Settings -> Click "Upgrade to Pro".<br>2. Enter Transaction ID: `TXN987654321`.<br>3. Drag-and-drop a payment screenshot image into the file upload block.<br>4. Click "Submit Upgrade Request". | 1. Screenshot uploads to storage (returns URL).<br>2. Form details are saved.<br>3. Upgrade form is replaced by status card: `"Upgrade Request Pending Review..."` | Positive |
| **TC_REP_03** | Settings `/settings` | Verify state retention of pending upgrade banner across logins. | 1. User has submitted a pending upgrade request. | 1. Sign out of the application.<br>2. Sign back in using same account.<br>3. Navigate to `/settings`. | 1. Upgrade Form is still locked.<br>2. Banner continues showing: `"Upgrade Request Pending Review..."` | Positive |
| **TC_REP_04** | Reports `/reports` | Verify CSV format exports formulas injections safety. | 1. Transaction Title entered as: `=SUM(A1:A10)`. | 1. Navigate to `/reports`. Select export type: `CSV Spreadsheet`. Click Generate.<br>2. Open downloaded CSV file in text editor and check content. | 1. CSV string values are escaped (prefixed with single quotes `'` or double quoted strictly).<br>2. Opening file in Excel does not auto-execute spreadsheet formulas (Formula Injection safe). | Negative |
| **TC_REP_05** | Settings `/settings` | Verify network connection dropout recovery during receipt upload. | 1. On Payment Proof Form. | 1. Start drag-and-drop receipt image upload.<br>2. Toggle network state to Offline mid-upload. | 1. Upload task fails gracefully.<br>2. Form displays action alert: `"Upload failed. Check internet connection and [Try Again]." `<br>3. Submit button stays disabled. | Negative |
| **TC_REP_06** | Settings `/settings` | Verify rejected upgrade reason message display. | 1. Admin rejected user's payment proof (ID TXN123) with reason: `"Receipt blurry"`. | 1. Log in to settings `/settings`. | 1. Screen displays banner message: `"Upgrade request rejected. Reason: Receipt blurry. Please resubmit."`<br>2. File upload card is unlocked. | Positive |

---

### 3.17 Admin Portal Module

This suite verifies page security routing blocks, thumbnail lightbox overlays, and session tokens drops.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_ADM_01** | Admin Portal `/admin/payments` | Verify full-screen lightbox inspection of payment receipt screenshot. | 1. A pending upgrade request exists. | 1. Navigate to `/admin/payments`.<br>2. Locate pending item list.<br>3. Click the thumbnail of the uploaded screenshot. | 1. Full-screen image lightbox opens displaying high-resolution view of receipt.<br>2. Close button closes modal successfully. | UI/UX |
| **TC_ADM_02** | Admin Portal `/admin/payments` | Verify receipt approval upgrades user plan to Pro. | 1. User `amit@email.com` has pending upgrade request with ID `TXN987654321`. | 1. Click "Approve Subscription" button.<br>2. Click Confirm on payment match prompt. | 1. Request is resolved and removed from queue.<br>2. In DB, `amit@email.com` user plan updates to `pro`. On Amit's next app refresh, header badge updates to gold `Pro`. | Positive |
| **TC_ADM_03** | Admin Portal `/admin/payments` | Verify receipt rejection requires reason and restores basic tier. | 1. User `raj@email.com` has pending upgrade request. | 1. Click "Reject Submission".<br>2. Input text reason: `"Transaction reference ID not found in bank ledger"`. Click Submit. | 1. Request is removed from queue.<br>2. Email is sent to `raj@email.com` containing rejection reason.<br>3. Raj's settings page unlocks the upgrade form to allow resubmission. | Positive |
| **TC_ADM_04** | Admin Portal `/admin/users` | Verify blocking a user forces immediate session termination. | 1. User `malicious@user.com` is active and logged in. | 1. Admin navigates to `/admin/users`.<br>2. Locate `malicious@user.com` and click "Block". Confirm action. | 1. User registry status badge updates to `Blocked` (red).<br>2. Malicious user's active session cookie is invalidated. On their next action, they are booted to `/signin` showing a blocked account error. | Negative |
| **TC_ADM_05** | Admin Portal URL | Verify access control prevention on Admin route for Basic role. | 1. User role set to `'user'` in auth token. | 1. Manually type URL in browser: `http://localhost:3000/admin/payments`. Press Enter. | 1. System blocks routing access.<br>2. User is redirected to `/dashboard`.<br>3. Toast warning: `"Access denied: Administrator privileges required."` | Negative |
| **TC_ADM_06** | Admin Dashboard | Verify admin dashboard numeric data updates dynamically. | 1. User count is 10. | 1. A new user registers successfully.<br>2. View admin dashboard metrics widgets. | 1. Total Registered Users widget increments to `11` dynamically. | Positive |
| **TC_ADM_07** | Admin Popups | Verify Rejection Reason popup character validation. | 1. Click "Reject Submission" on a payment. | 1. Popup appears asking for a reason.<br>2. Try submitting empty reason. | 1. Submission is blocked.<br>2. Mandatory text area flashes red: `"Please provide a rejection reason."` | Negative |
| **TC_ADM_08** | Admin Popups | Verify Block User confirmation modal ESC exit. | 1. In Users table, click "Block" on a user. | 1. A modal appears: `"Are you sure you want to block this user?"`.<br>2. Press the ESC key. | 1. The modal closes without blocking the user.<br>2. Status remains Active. | UI/UX |

---

### 3.18 Party & Contacts Management Module

This suite verifies party creation, contact tagging, default behaviors, and associated popup validation.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_PRT_01** | Parties `/parties` | Verify creation of a new party contact. | 1. User is on Parties list. | 1. Click "Add Party".<br>2. Enter Name: `Jane Doe`, Email: `jane@example.com`, Type: `VENDOR`.<br>3. Click Save. | 1. Party contact is saved to the database.<br>2. Card for `Jane Doe` appears in the list view. | Positive |
| **TC_PRT_02** | Party Popups | Verify Add Party popup validation limits. | 1. Click "Add Party" to open drawer/popup. | 1. Leave Name blank and click Save.<br>2. Enter invalid email format `jane@.com`. | 1. Form submission blocks.<br>2. Validation message appears: `"Name is required"` and `"Invalid email format."` | Negative |
| **TC_PRT_03** | Party Popups | Verify Edit Party popup auto-populates existing data. | 1. Party `Jane Doe` exists. | 1. Click "Edit" on Jane Doe's card. | 1. Edit popup opens.<br>2. Fields are pre-filled with Name: `Jane Doe`, Email: `jane@example.com`, Type: `VENDOR`. | UI/UX |
| **TC_PRT_04** | Party Popups | Verify Party soft delete confirmation modal. | 1. Party `Jane Doe` exists. | 1. Click "Delete" on Jane Doe's card.<br>2. Confirm deletion in the modal. | 1. Party is removed from active list (isDeleted = 1).<br>2. Modal closes and triggers success toast. | Positive |
| **TC_PRT_05** | Party Popups | Verify Transaction Party Selector dropdown. | 1. Active parties exist. | 1. Open "Add Transaction" popup.<br>2. Click on "Select Party" dropdown. | 1. Dropdown lists active parties.<br>2. Typing in the dropdown filters the contacts dynamically. | UI/UX |

---

### 3.19 Global System States & Exception Dictionary

This suite verifies network latency shimmers, error recovery loops, and offline boundaries.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_SYS_01** | Global | Verify skeleton loader components display during API loading delays. | 1. Network latency throttled to Slow 3G in Chrome DevTools. | 1. Navigate to `/dashboard` or `/transactions`. | 1. While database queries compile, page layout loads instantly.<br>2. Table rows and charts are replaced by shimmering skeleton layout blocks.<br>3. Skeletons disappear once data loads. | UI/UX |
| **TC_SYS_02** | Global | Verify network timeout toast displays on slow/no connection. | 1. Target server drops connection or runs extremely slow (> 10s). | 1. Click "Save" on any transaction form.<br>2. Observe response. | 1. Save button spinner halts.<br>2. Red warning toast appears: `"Connection timeout. The server took too long to respond..."` | Negative |
| **TC_SYS_03** | Global | Verify React error boundary recovery screen when rendering crashes. | 1. A component throw rendering error (e.g. data mapping of null attributes). | 1. Navigate to section with corrupted component data. | 1. Full page white-screen is prevented.<br>2. Panel displays card: `"Dashboard Component Error"` with collapsible stack trace.<br>3. Button `"Reload Dashboard Panel"` is rendered to restart component lifecycle. | Negative |
| **TC_SYS_04** | Global | Verify offline connectivity banner displays. | 1. App running. | 1. Disable browser network connections (simulate wifi drop). | 1. A global header banner displays: `"You are currently offline. Actions logged will sync when connection restores."` in amber color.<br>2. System blocks write buttons. | UI/UX |
| **TC_SYS_05** | Forms | Verify browser tab exit warnings during unsaved transactions. | 1. Transaction form is half-filled. | 1. Attempt to close browser tab or refresh page. | 1. Browser triggers system modal popup: `"Changes you made may not be saved. Are you sure you want to leave?"`<br>2. Tab does not close unless confirmed. | UI/UX |

---

### 3.20 Cross-Module Integration & Global State Sync

This suite verifies that actions taken in isolated popups or modules correctly update data models, dropdowns, and widgets synchronously across the entire application without requiring hard refreshes.

| Test ID | Module/Page | Test Description | Prerequisites | Test Steps | Expected Result | Test Type |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC_INT_01** | Dashboard & Transactions | Verify quick-action transaction instantly syncs to dashboard widgets. | 1. User is on `/dashboard`. | 1. Click floating "+ Add" button and log a `₹500` Expense.<br>2. Close popup and observe dashboard. | 1. "Recent Activity" ledger immediately shows the new `₹500` row.<br>2. "Liquid Funds" widget subtracts `₹500` instantly via global state (Redux/Zustand) without a page reload. | Positive |
| **TC_INT_02** | Party & Transactions | Verify Party soft-deletion retains historical ledger accuracy. | 1. Party `Jane Doe` exists with past transactions. | 1. Navigate to `/parties` and Delete `Jane Doe`.<br>2. Navigate to `/transactions`. | 1. Past transactions involving Jane Doe are not deleted.<br>2. Party column text dynamically appends `"(Deleted)"` to preserve historical clarity. | Positive |
| **TC_INT_03** | Party & Settings | Verify Party detail modification syncs across Loan Module. | 1. Party `Vendor A` has an active loan in `/loans`. | 1. Navigate to Settings/Parties.<br>2. Edit Party name to `Vendor B`.<br>3. Navigate to `/loans`. | 1. The active loan card automatically reflects the updated counterparty name `Vendor B`. | Positive |
| **TC_INT_04** | Accounts & Transactions | Verify historical transaction deletion restores cross-module account balances. | 1. HDFC Account balance is `₹10,000`. Transaction history contains a `₹2,000` expense from HDFC. | 1. Navigate to `/transactions`.<br>2. Delete the `₹2,000` expense.<br>3. Open Accounts drawer (`/accounts`). | 1. HDFC Account card instantly updates balance to `₹12,000`.<br>2. Dashboard Net Worth updates to reflect the restored liquidity. | Positive |
| **TC_INT_05** | Popups & Global State | Verify inline creation from Transaction Popup updates global registries. | 1. Open "Add Transaction" popup. | 1. In Category/Party dropdown, click "+ Add New" inline.<br>2. Create new item `Freelance Client`. Save transaction.<br>3. Check `/parties` registry. | 1. The transaction saves successfully with the new item.<br>2. `Freelance Client` is globally available in the Parties registry page. | Positive |
| **TC_INT_06** | Budgets & Categories | Verify modifying Category impacts active Budget Ceilings. | 1. Active Budget exists for `Groceries`. | 1. Navigate to `/categories` and rename `Groceries` to `Daily Needs`.<br>2. Navigate to `/budget`. | 1. The Budget card header updates to `Daily Needs`.<br>2. The spent limit and 80% threshold logic remains fully intact and tied to the new name. | Positive |
