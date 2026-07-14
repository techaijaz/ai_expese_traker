# Capistat — Feature List & Test Plan

> **Project:** AI Expense Tracker (Capistat)  
> **Path:** `c:\DDRIVE\nodeprojects\ai_expese_traker_monolith`  
> **Stack:** Node.js/Express backend · React/Vite web · Expo mobile · MySQL/MariaDB

Use this file as the single source of truth when testing feature-by-feature in new chats.

**How to use in Cursor:** `@TESTING.md` attach karke bolo — e.g. *"Test 1.1 karo"* or *"Next pending test run karo"*.

---

## Platform Overview

| Platform | Scope |
|----------|-------|
| **Web App** | Dashboard, Transactions, Accounts, Budget, Loans, Split, Reports, Settings, Admin |
| **Mobile App** | Same core features + **SMS Import (Android only)** + Subscription screen |
| **Backend API** | Common API for all clients — `http://localhost:8080/api/v1` |

**Dev URLs (local):**
- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8080`

---

## Testing Progress

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 1.1 | Sign Up | ⏳ Planned | Mobile bug: wrong register payload — see [Known Bugs](#known-bugs) |
| 1.2 | Email Verification | ☐ Pending | |
| 1.3+ | … | ☐ Pending | Update this table as you test |

**Legend:** ☐ Pending · ⏳ In progress · ✅ Pass · ❌ Fail

---

## Known Bugs

| ID | Feature | Platform | Description |
|----|---------|----------|-------------|
| BUG-001 | Sign Up | Mobile | `AuthService.register` sends `{ name, email, password }` but API expects `{ firstName, lastName, email, password, consent: 1 }` — file: `mobileapp/src/services/AuthService.js` |

---

## Recommended Testing Order

```
Auth (1) → Onboarding (2) → Dashboard (3) → Transactions (4) → Accounts (5)
→ Categories (6) → Counterparties (7) → Budget (8) → Recurring (9)
→ Loans (10) → Bill Split (11) → Assets (12) → Net Worth (13)
→ Reports (14) → AI Chatbot (15) → SMS Import (16) → Notifications (17)
→ Settings (18) → Admin (19)
```

---

## 1. Authentication & User Management

| # | Feature | What to Test |
|---|---------|--------------|
| 1.1 | **Sign Up** | Email/password se naya account |
| 1.2 | **Email Verification** | Signup ke baad email confirm link |
| 1.3 | **Sign In** | Email + password login |
| 1.4 | **Google Login** | Google OAuth se login |
| 1.5 | **Forgot Password** | Reset link email par aaye |
| 1.6 | **Reset Password** | Token se naya password set ho |
| 1.7 | **Logout** | Session clear ho, login page par redirect |
| 1.8 | **Change Password** | Settings se password update |
| 1.9 | **Avatar Upload** | Profile photo upload/update |
| 1.10 | **Resend Verification** | Unverified user ko dobara email |

**API:** `POST /api/v1/users/register`, `/login`, `/google-login`, `/forgot-password`, `/reset-password/:token`, `/logout`, `/change-password`, `/avatar`, `/resend-verification`

**Sign Up payload (required):**
```json
{
  "firstName": "Test",
  "lastName": "User",
  "email": "test@example.com",
  "phone": "9876543210",
  "password": "Password@123",
  "consent": 1
}
```
Password: min 8 chars, uppercase, lowercase, number, special (`@$!%*?&#`).

---

## 2. Onboarding (New User)

| # | Feature | What to Test |
|---|---------|--------------|
| 2.1 | **Welcome Step** | Pehli screen load ho |
| 2.2 | **Preferences** | Language, currency (INR), date format, theme, accent color |
| 2.3 | **First Account Setup** | Bank / Credit Card / Wallet / Investment account create |
| 2.4 | **Skip Onboarding** | Skip karke dashboard par jana |
| 2.5 | **Complete Onboarding** | Finish ke baad dashboard + settings save |

**Routes:** Web `/onboarding` · Mobile `/onboarding` · API `POST /api/v1/onboarding/complete`, `/skip`

---

## 3. Dashboard (Home)

| # | Feature | What to Test |
|---|---------|--------------|
| 3.1 | **KPI Cards** | Total income, expense, net balance |
| 3.2 | **Cash Flow Chart** | Income vs expense trend |
| 3.3 | **Spending Donut** | Category-wise spending breakdown |
| 3.4 | **Budget Overview** | Active budgets ka progress |
| 3.5 | **Upcoming Payments** | Recurring/upcoming bills dikhein |
| 3.6 | **Recent Transactions** | Latest transactions list |
| 3.7 | **Date Range Filter** | Period change par data update |

**Routes:** Web `/dashboard` · Mobile `/(tabs)/dashboard`

---

## 4. Transactions (Core)

| # | Feature | What to Test |
|---|---------|--------------|
| 4.1 | **Add Expense** | Amount, category, account, date, notes |
| 4.2 | **Add Income** | Salary/income entry |
| 4.3 | **Fund Transfer** | Account se account transfer |
| 4.4 | **Debt Transaction** | Udhaar lena/dena |
| 4.5 | **Repayment** | Debt settle karna |
| 4.6 | **Edit Transaction** | Existing entry update |
| 4.7 | **Delete Transaction** | Entry remove + balance update |
| 4.8 | **Filters** | Type, category, account, date range |
| 4.9 | **Pagination** | Page-wise list (mobile/web) |
| 4.10 | **Transaction Summary** | Inflow, outflow, net total |
| 4.11 | **Party/Counterparty Link** | Transaction mein contact attach |

**Transaction types:** `expense`, `income`, `transfer`, `debt`, `repayment`

**Routes:** Web `/transactions` · Mobile `/(tabs)/transactions`, `/(tabs)/add` · API `/api/v1/transactions`

---

## 5. Accounts

| # | Feature | What to Test |
|---|---------|--------------|
| 5.1 | **Create Account** | Bank, Credit Card, Wallet, Investment, Cash |
| 5.2 | **Edit Account** | Name, type, details update |
| 5.3 | **Delete Account** | Account remove |
| 5.4 | **Opening Balance** | Initial balance set/view |
| 5.5 | **Add Money** | Account mein balance add |
| 5.6 | **Fund Transfer** | Do accounts ke beech transfer |
| 5.7 | **Real-time Balance** | Transaction ke baad balance update |

**Routes:** Web `/accounts` · Mobile `/accounts` · API `/api/v1/accounts`

---

## 6. Categories

| # | Feature | What to Test |
|---|---------|--------------|
| 6.1 | **View Categories** | Income + Expense categories grouped |
| 6.2 | **Add Category** | Custom category with icon |
| 6.3 | **Edit Category** | Name/icon update |
| 6.4 | **Delete Category** | Unused category remove |

**Routes:** Web `/categories` · Mobile `/categories` · API `/api/v1/categories`

---

## 7. Counterparties (Parties / Contacts)

| # | Feature | What to Test |
|---|---------|--------------|
| 7.1 | **Add Party** | Friend/family/vendor contact |
| 7.2 | **Edit Party** | Name, relation update |
| 7.3 | **Delete Party** | Contact remove |
| 7.4 | **Net Debt per Party** | Kitna lena/dena hai dikhe |

**Routes:** Web Settings · Mobile `/counterparties`, `/settings/counterparties` · API `/api/v1/parties`

---

## 8. Budget

| # | Feature | What to Test |
|---|---------|--------------|
| 8.1 | **Create Budget** | Category-wise monthly limit |
| 8.2 | **Budget Performance** | Spent vs limit progress |
| 8.3 | **Edit Budget** | Limit update |
| 8.4 | **Delete Budget** | Budget remove |

**Routes:** Web `/budget` · Mobile `/budget` · API `/api/v1/budgets`, `/budget/performance`

---

## 9. Recurring Transactions

| # | Feature | What to Test |
|---|---------|--------------|
| 9.1 | **Create Recurring** | Monthly/weekly bill ya salary |
| 9.2 | **Toggle Active/Pause** | Recurring on/off |
| 9.3 | **Edit Recurring** | Amount, frequency update |
| 9.4 | **Delete Recurring** | Rule remove |
| 9.5 | **Recurring History** | Past auto-generated entries |

**Routes:** Web `/recurring` · Mobile `/recurring` · API `/api/v1/recurring-transactions`

---

## 10. Loans & Debt

### Personal Debt (Udhaar)

| # | Feature | What to Test |
|---|---------|--------------|
| 10.1 | **Add Personal Loan** | Friend/family se lena/dena |
| 10.2 | **Settle Personal Debt** | Full/partial settlement |
| 10.3 | **Delete Personal Loan** | Entry remove |

### Formal Loans (Bank / EMI)

| # | Feature | What to Test |
|---|---------|--------------|
| 10.4 | **Add Formal Loan** | EMI, interest rate, tenure |
| 10.5 | **Pay EMI** | Monthly EMI payment record |
| 10.6 | **Prepayment** | Extra payment / foreclose |
| 10.7 | **Simulate Prepayment** | Savings calculation preview |
| 10.8 | **Loan Schedule** | EMI breakdown view |
| 10.9 | **Total Debt Summary** | Personal + formal + credit card total |

**Routes:** Web `/loans` · Mobile `/loans` · API `/api/v1/loans`, `/api/v1/formal-loans`

---

## 11. Bill Split

| # | Feature | What to Test |
|---|---------|--------------|
| 11.1 | **Create Split Event** | Trip/dinner event banao |
| 11.2 | **Invite Members** | Dusre users ko invite |
| 11.3 | **Accept Invite** | Invite accept karke join |
| 11.4 | **Add Spend** | Event mein expense add |
| 11.5 | **Settlement View** | Kaun kisko kitna dega |
| 11.6 | **Event Status** | Open/closed status update |

**Routes:** Web `/split`, `/split/:id` · Mobile `/split`, `/split-detail` · API `/api/v1/split-events`

---

## 12. Assets

| # | Feature | What to Test |
|---|---------|--------------|
| 12.1 | **Add Asset** | Gold, property, investment, etc. |
| 12.2 | **Edit Asset** | Current value update |
| 12.3 | **Delete Asset** | Asset remove |
| 12.4 | **Asset in Net Worth** | Net worth mein include ho |

**Routes:** Web `/assets` · Mobile `/assets` · API `/api/v1/assets`

---

## 13. Net Worth

| # | Feature | What to Test |
|---|---------|--------------|
| 13.1 | **Current Net Worth** | Assets − Liabilities total |
| 13.2 | **Net Worth History** | Time ke saath trend chart |
| 13.3 | **Breakdown** | Accounts + assets + debts breakdown |

**Routes:** Web `/net-worth` · Mobile `/net-worth` · API `/api/v1/net-worth`, `/net-worth/history`

---

## 14. Reports & Analytics

| # | Feature | What to Test |
|---|---------|--------------|
| 14.1 | **Overview Report** | Period summary |
| 14.2 | **Category Report** | Top spending categories |
| 14.3 | **Trend Chart** | Income/expense over time |
| 14.4 | **Upcoming Bills** | Future recurring payments |
| 14.5 | **Recent Activity** | Latest transactions report |
| 14.6 | **Export Report** | Data export (CSV/PDF) |
| 14.7 | **Financial Analysis** | Deep analysis page |

**Routes:** Web `/reports`, `/analysis` · Mobile `/(tabs)/analytics`, `/analysis` · API `/api/v1/reports/*`

---

## 15. AI Chatbot

| # | Feature | What to Test |
|---|---------|--------------|
| 15.1 | **Chat UI** | Floating chatbot open/close |
| 15.2 | **Query Accounts** | "Mere accounts dikhao" |
| 15.3 | **Query Spending** | "Is month kitna kharcha hua?" |
| 15.4 | **Query by Category** | "Food par kitna spend?" |
| 15.5 | **Query Net Worth / Debt** | "Total net worth / karza kitna?" |
| 15.6 | **Add Transaction via Chat** | Chat se transaction add |
| 15.7 | **Query Budgets/Recurring/Loans/Split** | AI tools se data fetch |

**API:** `POST /api/v1/chat` · Components: `frontend/src/components/chat/Chatbot.jsx`, `mobileapp/src/components/common/Chatbot.js`

---

## 16. SMS Import (Mobile — Android Only)

| # | Feature | What to Test |
|---|---------|--------------|
| 16.1 | **SMS Permission** | Android SMS read permission |
| 16.2 | **Auto Import Toggle** | Background SMS parsing on/off |
| 16.3 | **Parse Mode** | Regex vs AI parsing |
| 16.4 | **Bank SMS Detection** | Bank transaction SMS identify |
| 16.5 | **Approve Transaction** | Parsed SMS se transaction approve |
| 16.6 | **Reject Transaction** | Wrong parse ko reject |

**Route:** Mobile `/settings/sms-import` · API `/api/v1/sms/webhook`, `/:publicId/approve`, `/:publicId/reject`

---

## 17. Notifications

| # | Feature | What to Test |
|---|---------|--------------|
| 17.1 | **View Notifications** | Notification list |
| 17.2 | **Mark as Read** | Single notification read |
| 17.3 | **Mark All Read** | Sab read mark |
| 17.4 | **Delete Notification** | Notification remove |

**API:** `/api/v1/notifications`

---

## 18. Settings

| # | Feature | What to Test |
|---|---------|--------------|
| 18.1 | **User Identity** | Name, email, password setup |
| 18.2 | **Appearance** | Theme (dark/light), accent color |
| 18.3 | **Regional Specs** | Currency, date format, decimal places, fiscal year |
| 18.4 | **Taxonomy** | Category structure manage |
| 18.5 | **Data Export** | Full user data export |
| 18.6 | **System Metrics** | Storage stats, usage info |
| 18.7 | **Hard Reset** | Saara data delete (password confirm) |
| 18.8 | **Multi-language (i18n)** | Hindi/English language switch |
| 18.9 | **Subscription** (Mobile) | Plan view, upgrade button |

**Routes:** Web `/settings` · Mobile `/(tabs)/settings`, `/settings/*` · API `/api/v1/user-settings`, `/users/export`

---

## 19. Admin Panel (Admin Role Only)

| # | Feature | What to Test |
|---|---------|--------------|
| 19.1 | **Admin Dashboard** | System stats |
| 19.2 | **User List** | Saare users dekho |
| 19.3 | **User Details** | Individual user info |
| 19.4 | **Change User Role** | User ko admin/user banao |
| 19.5 | **Block/Unblock User** | User access control |
| 19.6 | **Delete User** | User account remove |

**Routes:** Web `/admin/dashboard`, `/admin/users` · Mobile `/admin/dashboard`, `/admin/users` · API `/api/v1/admin/*`

---

## 20. Web-Specific Extras

| # | Feature | What to Test |
|---|---------|--------------|
| 20.1 | **PWA / Offline** | Offline banner + cached routes |
| 20.2 | **Responsive UI** | Mobile/tablet/desktop layout |
| 20.3 | **Side Menu Navigation** | Saari pages accessible |

---

## Feature Count Summary

| Category | Count |
|----------|-------|
| Auth | 10 |
| Onboarding | 5 |
| Dashboard | 7 |
| Transactions | 11 |
| Accounts | 7 |
| Categories | 4 |
| Counterparties | 4 |
| Budget | 4 |
| Recurring | 5 |
| Loans | 9 |
| Bill Split | 6 |
| Assets | 4 |
| Net Worth | 3 |
| Reports | 7 |
| AI Chatbot | 7 |
| SMS Import | 6 |
| Notifications | 4 |
| Settings | 9 |
| Admin | 6 |
| Web Extras | 3 |
| **Total** | **~111 test points** |

---

## New Chat Handoff Template

Copy into a new Cursor chat when context is full:

```text
Continue Capistat testing. Reference: @TESTING.md

Update the Testing Progress table in TESTING.md as we go.
Next test: [e.g. 1.1 Sign Up]
Platform: [Web / Mobile / Both]
```

---

*Last updated: 2026-07-15*
