# Android app shell: Dashboard, Settings and navigation: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Android app's single home screen with a shell (top bar, bottom bar, More panel), a Dashboard that matches the web dashboard, and a Settings page that holds today's SMS access, App lock and Log out.

**Architecture:** Plain React Native `View`/`Text` components from one `theme.js` and a small `ui/` set. One list in `shell/nav.js` generates the bottom bar and the More panel. `Shell.js` keeps the open page key in state, no navigation library. Each Dashboard card loads its own data and fails alone. Card logic that has no UI in it sits in pure files tested with `node --test`.

**Tech Stack:** Expo 58, React Native 0.88.2, React 19.3, `react-native-svg` (the only new dependency), `node --test` for pure logic.

**Spec:** `docs/superpowers/specs/2026-12-23-android-app-shell-design.md`. Web files to match: `frontend/src/features/dashboard/components/*`, `frontend/src/layouts/{Header,BottomBar,SideMenu}.jsx`, `frontend/src/index.css` (light tokens), `frontend/src/utils/{dashboardMath,format}.js`.

## Global Constraints

- Light theme only. Accent `#f58a38`, text `#2b1608` / `#75553f` / `#8a6d59`, card background `#fff`, card radius 26, DM Sans and Outfit fonts as on the web (if the fonts are not in the app, system font is accepted for now and noted in the final report).
- No navigation library, no UI kit, no state library. One new dependency only: `react-native-svg`.
- API unchanged. Dashboard calls exactly: `/accounts`, `/reports/overview`, `/reports/categories`, `/net-worth`, `/reports/recent`, `/reports/upcoming`, `/budget/performance`, via `api.request('GET', path)` from `src/session.js`. The api wrapper already returns `json.data`.
- Money and dates must match the web: rupees, Indian grouping, 2 decimals; whole rupees on the net worth card.
- No screen shows SMS text, sender or amount. Do not touch `modules/sms-capture`, `AuthScreen`, `LockScreen`, `lock.js`, `lockPolicy.js`, `api.js`.
- Bell, AI assistant, avatar, "+", "Mark paid", "This month" picker, "See the full picture", "Manage", "View all" are drawn as on the web and do nothing yet. Pages other than Dashboard and Settings are `ready: false` and tapping them does nothing.
- Pure-logic files must not import `react-native` (so `node --test` can load them). Test files are `*.test.mjs` in `mobileapp/src/`, added to the `test` script in `package.json`.
- Run mobile tests with `cd mobileapp && npm test`. Never commit `mobileapp/eslint.config.js` or the root `Aijaz-Account - Invest (1).csv`. Commit only when the user asks.

## Builder's calls (the spec left these open)

- **Sharing logic with the web: copy, not share.** `safeToSpend` and the card logic need `dayjs` on the web; the app has none. Copies are written with `Date`, and tests pin them to the same numbers as `frontend/src/utils/dashboardMath.test.js`.
- **Icons: no icon package.** Copy the SVG node arrays of the ~20 lucide icons used from `frontend/node_modules/lucide-react/dist/esm/icons/*.js` into `src/ui/icons.js` and draw them with `react-native-svg`.
- **Money format:** hand-written Indian grouping, not `Intl` (identical in node tests and on the phone).
- **Refresh:** every card reloads when the app returns to the foreground and when its "Try again" is tapped. No pull-to-refresh.
- **Left out of this plan (not in the spec):** the web's "Add your first transaction" card and "Verify your email" banner.

## Review Focus

- Every Dashboard API call fails (offline): each card shows "Could not load … Try again", header and bar still work.
- Brand-new user: empty arrays and `{}` bodies for every endpoint show the empty texts, never `NaN`, `undefined` or a crash.
- Negative net worth and negative safe-to-spend show "− ₹…" and the amber tone, not "₹-…".
- Credit-card account with a positive balance, deleted accounts, and card bills in `upcoming` are not double counted in safe-to-spend.
- Admin and non-admin user: the Administration section appears only for `role === 'admin'`.
- Phone back button: from Settings or More it returns to Dashboard; on Dashboard it exits; with the More panel open it closes the panel first.
- Lock screen and sign-in still work and the keyboard still does not cover the login fields after `App.js` changes.

---

### Task 1: Pure logic, money format and dashboard calculations

**Files:**
- Create: `mobileapp/src/format.js`, `mobileapp/src/dashboardLogic.js`
- Test: `mobileapp/src/format.test.mjs`, `mobileapp/src/dashboardLogic.test.mjs`
- Modify: `mobileapp/package.json` (add both tests to the `test` script)

**Interfaces:**
- Produces:
  - `formatAmount(amount: number, digits = 2): string` → `₹1,23,456.50`; negative → `-₹1,000.00`; `digits = 0` rounds to whole rupees.
  - `daysUntil(dueDate: 'YYYY-MM-DD', now: Date): number` (calendar days, local midnight to midnight).
  - `dueWhen(days): string` and `dueTone(days): 'late' | 'soon' | 'later'`, same words and thresholds as `UpcomingPayments.jsx`.
  - `safeToSpend(accounts, upcoming, now = new Date()): { money, cards, bills, safe, daysLeft, perDay }`, the same arithmetic as `frontend/src/utils/dashboardMath.js`.
  - `netWorthLines(overview, upcoming, now): { plus: Line[], minus: Line[], net: number, tag: 'Positive' | 'Negative' | null }` where `Line = { label, hint, value }`; labels, filters (`value > 0`) and the card-dues hint `"₹X to pay by D MMM"` exactly as `NetWorthCard.jsx`.
  - `periodRows(overview): { label, value, mark, tone: 'in'|'out'|'saved', note }[]` as `PeriodTotals.jsx`.
  - `budgetRing(b, daysLeft): { name, percent, over, color: 'red'|'accent'|'green', note }` as `BudgetOverview.jsx` (accent from 70, red from 100).
  - `categoryRows(categories): { name, value, share }[]` (top 4 plus "Other"; `[]` when total ≤ 0) as `CategoryBars.jsx`.
  - `recentRow(txn): { title, sign: '' | '+' | '-', isIn, isTransfer, about: string }` as `RecentTransactionsMini.jsx` (use `DD/MM/YYYY` for the date).

- [ ] **Step 1: Write the failing tests.** `format.test.mjs`: `formatAmount(123456.5)` is `₹1,23,456.50`; `formatAmount(0)` is `₹0.00`; `formatAmount(-1000, 0)` is `-₹1,000`; `formatAmount(99999.999, 0)` is `₹1,00,000`. `dashboardLogic.test.mjs`: copy the fixtures and expected numbers from `frontend/src/utils/dashboardMath.test.js` for `safeToSpend`; `dueWhen(-1)` is `1 day late`, `dueWhen(0)` `Due today`, `dueWhen(1)` `Due tomorrow`, `dueWhen(5)` `in 5 days`; `dueTone(7)` is `soon`, `dueTone(8)` `later`; `budgetRing` with spent 70 of 100 gives percent 70 and color `accent`, spent 120 of 100 gives `over` true and note `₹20.00 over`; `categoryRows` with six categories returns five rows, last named `Other`; with `[]` returns `[]`; `netWorthLines` with `{ netWorth: -500, liquidAssets: 0, … }` gives `tag: 'Negative'` and no lines with zero value; `recentRow({ type: 'Debt', debtType: 'BORROWED', … })` is money in.
- [ ] **Step 2: Run** `cd mobileapp && npm test`. Expected: the two new files FAIL (modules missing).
- [ ] **Step 3: Implement** `format.js` and `dashboardLogic.js` with the signatures above, porting each web function line for line with `Date` in place of `dayjs`.
- [ ] **Step 4: Run** `cd mobileapp && npm test`. Expected: all suites PASS (existing 3 plus 2 new).
- [ ] **Step 5: Commit** (only if the user has asked): `feat(mobile): money format and dashboard calculations`.

### Task 2: Theme, icons and the UI set

**Files:**
- Create: `mobileapp/src/theme.js`, `mobileapp/src/ui/icons.js`, `mobileapp/src/ui/Icon.js`, `mobileapp/src/ui/index.js` (exports `Card`, `Row`, `Pill`, `Toggle`, `Section`, `PanelState`)
- Modify: `mobileapp/package.json` and lockfile (`npx expo install react-native-svg`)
- Keep: `src/ui.js` (`Button`, `Field`, `LinkText`, `colors`, `warm`) used by sign-in; import it from the new screens, do not duplicate it.

**Interfaces:**
- Produces:
  - `theme`: `{ bg, bg2, bg3, bg4, bg5, text, text2, text3, border, accent, accentGlow, green, greenBg, red, redBg, amber, amberBg, link, radius: { card: 26, tile: 15, pill: 999 }, shadow }`. Values from `frontend/src/index.css` lines 15-66 with `color-mix` against `#fff` worked out as plain hex (for accent `#f58a38`: bg `#fffaf7`, bg3 `#fef6ef`, bg4 `#fef0e5`, bg5 `#fde3cf`); links `#e0701a`. Check against the approved mockup.
  - `<Icon name size color strokeWidth />` for: `LayoutDashboard ArrowLeftRight Building2 MoreHorizontal Plus Wallet RefreshCcw Handshake Users TrendingUp HandCoins FileText ChartLine Settings ShieldCheck LogOut X Bot Bell ChevronDown ChevronRight`.
  - `<Card style>` (white, border, radius 26, soft shadow), `<Row mark tone title right>{children}</Row>` (the 48 px tile row of `Panel.jsx`), `<Pill tone>`, `<Toggle value onValueChange label>` (RN `Switch` with `trackColor={{ true: theme.accent }}`), `<Section title>`.
  - `<PanelState data what onRetry>{(data) => node}</PanelState>`: `data === undefined` → grey pulse block; `data instanceof Error` → "Could not load {what}." and a "Try again" button calling `onRetry`; otherwise `children(data)`. Same contract as web `Panel`.

- [ ] **Step 1: Install** `cd mobileapp && npx expo install react-native-svg`. Expected: package added with the version Expo 58 pins.
- [ ] **Step 2: Write** the files above. For `icons.js`, copy the node arrays of the listed icons from `frontend/node_modules/lucide-react/dist/esm/icons/`; `Icon.js` renders them with `Svg`, `Path`, `Circle`, `Rect`, `Line`, `Polyline` at 24x24 viewBox, `fill="none"`, round caps and joins.
- [ ] **Step 3: Lint.** Run `cd mobileapp && npm run lint`. Expected: no new errors in the new files (the pre-existing ones in `HomeScreen`/`SmsCard` are known).
- [ ] **Step 4: Commit** (only if asked): `feat(mobile): theme, icons and UI set`.

### Task 3: Shell, navigation list and Settings

**Files:**
- Create: `mobileapp/src/shell/nav.js`, `mobileapp/src/shell/Shell.js`, `mobileapp/src/shell/TopBar.js`, `mobileapp/src/shell/BottomBar.js`, `mobileapp/src/shell/MorePanel.js`, `mobileapp/src/screens/Settings.js`, `mobileapp/src/screens/Soon.js`
- Test: `mobileapp/src/shell/nav.test.mjs` (add to `test` script)
- Modify: `mobileapp/App.js` (logged-in branch renders `<Shell user lock onLockChange onLogout />` instead of `ScrollView` + `HomeScreen`; the sign-in branch keeps its `ScrollView`), `mobileapp/src/SmsCard.js` (remove "Recent messages" list, its 3-second polling timer and the `items` state; keep switch, "Send a test message", battery section; re-check battery state when the app returns to the foreground)
- Delete: `mobileapp/src/HomeScreen.js` (its content moves to `Settings.js`)

**Interfaces:**
- Consumes: Task 2 `theme`, `Icon`, `Card`, `Toggle`, `Section`; existing `LockCard`, `SmsCard`, `Button` from `src/ui.js`, `withoutLock` from `src/lock.js`.
- Produces:
  - `nav.js`: `NAV: { key, label, icon, section: null|'Money'|'Insights'|'Administration'|'footer', bar: boolean, ready: boolean, adminOnly?: boolean }[]` in the web sidebar order (Dashboard, Transactions, Accounts; Budget, Recurring, Loans, Bill Split, Net Worth, Zakat; Reports, Analysis; admin Dashboard, Users; footer Settings). `ready` is true for `dashboard` and `settings` only. `bar` is true for dashboard, transactions, accounts.
  - `visibleNav(user): NAV` drops `adminOnly` entries unless `user.role === 'admin'`; `barItems(): NAV` returns the three bar entries; `canOpen(key): boolean` is `ready` of that entry.
  - `Shell({ user, lock, onLockChange, onLogout })`: state `page` (default `'dashboard'`), `moreOpen`. `go(key)` ignores `!canOpen(key)`. Android `BackHandler`: close the panel; else if `page !== 'dashboard'` go to dashboard; else return false (exit). Scroll lives inside the shell. Dashboard is imported lazily in Task 4; until then render `Soon`.
  - `Settings({ user, lock, onLockChange, onLogout })`: cards in this order: SMS access (granted check on mount and on returning to the app, "Allow SMS access", the restricted-settings hint, "Open app settings", then `SmsCard` when allowed), `LockCard`, "Log out" with the same confirmation alert as the old `HomeScreen`. No Server card, no "Open Capistat on the web".

- [ ] **Step 1: Write the failing test** `nav.test.mjs`: `visibleNav({ role: 'user' })` has no `adminOnly` entry and `visibleNav({ role: 'admin' })` has two; `barItems().map(i => i.key)` is `['dashboard','transactions','accounts']`; `canOpen('dashboard')` and `canOpen('settings')` are true, `canOpen('budget')` and `canOpen('nope')` are false.
- [ ] **Step 2: Run** `cd mobileapp && npm test`. Expected: `nav.test.mjs` FAILS (module missing).
- [ ] **Step 3: Implement** `nav.js` (pure, no `react-native` import), then the shell files and `Settings.js` as described. Top bar: greeting "Good morning/afternoon/evening, {firstName}" and the long date on Dashboard (same rule as `Header.jsx`), the page label elsewhere; right side Bot, Bell, avatar with initials. Bottom bar: bar entries, raised gradient "+", More. More panel: sections from `visibleNav`, "Soon" tag on `!ready` entries, Settings and Log out at the foot, closes on a tap outside.
- [ ] **Step 4: Run** `cd mobileapp && npm test` and `npm run lint`. Expected: all PASS, no new lint errors.
- [ ] **Step 5: Check by eye** (needs the new APK, see Task 6 for building it): sign in, land on the shell, open More and Settings, switch SMS access and App lock, send the test message, log out. Compare with the Settings and More screens of the mockup.
- [ ] **Step 6: Commit** (only if asked): `feat(mobile): app shell and Settings page`.

### Task 4: Dashboard data and the first cards (Net worth, Pay next, Safe to spend)

**Files:**
- Create: `mobileapp/src/screens/Dashboard/index.js`, `useDashboardData.js`, `NetWorthCard.js`, `UpcomingPayments.js`, `SafeToSpend.js`
- Modify: `mobileapp/src/shell/Shell.js` (render `Dashboard` for `dashboard`)

**Interfaces:**
- Consumes: `api` from `src/session.js`; Task 1 `formatAmount`, `netWorthLines`, `dueWhen`, `dueTone`, `daysUntil`, `safeToSpend`; Task 2 `Card`, `Row`, `Pill`, `PanelState`.
- Produces: `useDashboardData(): { data: Record<'accounts'|'overview'|'categories'|'networth'|'recent'|'upcoming'|'budgets', value | undefined | Error>, reload(): void }`. Same call list and shaping as the `useEffect` in `Dashboard.jsx` (`categories` → `.categories`; everything but `overview` and `networth` coerced to an array). Each key arrives and fails alone. Reloads on `reload()` and when `AppState` becomes `active`. `Dashboard({})` renders cards in web order: Net worth, Pay next, You can safely spend, "This month" (Task 5), Budgets, Where it went, Recent; with the drawn-but-inert "This month" pill at the top.

- [ ] **Step 1: Write** `useDashboardData.js` (a cancelled flag like the web effect so a late reply after unmount is ignored) and the three cards from the web files, using `netWorthLines`, `dueWhen`/`dueTone` and `safeToSpend`. Show 4 payments and "N more due later". Net worth card shows whole rupees and "See the full picture" as inert link text.
- [ ] **Step 2: Run** `cd mobileapp && npm test` and `npm run lint`. Expected: PASS, no new lint errors.
- [ ] **Step 3: Check by eye** on the phone against the web dashboard for the same account: net worth lines, total and tag; payments, days and totals; safe-to-spend and per-day. Turn off Wi-Fi and reopen: each card shows "Could not load …" and "Try again" works after reconnecting.
- [ ] **Step 4: Commit** (only if asked): `feat(mobile): Dashboard with net worth, payments and safe to spend`.

### Task 5: Remaining cards (This month, Budgets, Where it went, Recent)

**Files:**
- Create: `mobileapp/src/screens/Dashboard/PeriodTotals.js`, `BudgetOverview.js`, `CategoryBars.js`, `RecentTransactions.js`
- Modify: `mobileapp/src/screens/Dashboard/index.js`

**Interfaces:**
- Consumes: Task 1 `periodRows`, `budgetRing`, `categoryRows`, `recentRow`, `formatAmount`; Task 4 `useDashboardData`; Task 2 `Row`, `PanelState`, `Icon`.
- Produces: four card components, each `({ data })`. Budgets: three rings per row, first six budgets, ring drawn with `react-native-svg` `Circle` and `strokeDasharray` as in `BudgetOverview.jsx` (r 40, circumference 251.3), colour from `budgetRing`. "Where it went": the segmented bar plus up to five legend rows, shades from `theme.accent` as in `CategoryBars.jsx`. "This month" title is fixed text. Recent: five rows, "View all" and "Manage" drawn but inert.

- [ ] **Step 1: Write** the four components and add them to `Dashboard/index.js` in web order.
- [ ] **Step 2: Run** `cd mobileapp && npm test` and `npm run lint`. Expected: PASS, no new lint errors.
- [ ] **Step 3: Check by eye** against the web dashboard and the mockup: totals and the "more/less than before" notes, ring percentages and colours, category shares add to the bar, recent signs and colours (income and money-in debts green with `+`, transfers no sign). Test a fresh account (or mock empty replies): each card shows its empty text.
- [ ] **Step 4: Commit** (only if asked): `feat(mobile): Dashboard totals, budgets, categories and recent`.

### Task 6: Preview APK and final check

**Files:**
- Modify: none expected (build only; bump nothing unless EAS requires it).

- [ ] **Step 1: Ask the user before building.** An EAS cloud build uses their Expo account. Ask: "Kya main `eas build --profile preview --platform android` chala doon?" Do not run it before a yes.
- [ ] **Step 2: Build** with `cd mobileapp && npx eas build --profile preview --platform android` once approved. Expected: an APK link. The build carries `react-native-svg` and the Union Bank amount filter fix already in `SmsFilter.kt`.
- [ ] **Step 3: Hand the link to the user to install.** Walk through the Review Focus list on the phone: offline Dashboard, back button, admin account, lock and sign-in flows, SMS allow and test message. Report any item not checked.
- [ ] **Step 4: Run the full checks:** `cd mobileapp && npm test` and `npm run lint`. Report failing tests first, with the cause, if any.

---

## Self-review notes

- Spec coverage: shell and nav list (Task 3), "Soon" and inert pages (Task 3), Dashboard cards and API calls (Tasks 4-5), Settings content and removals (Task 3), theme, icons and one dependency (Task 2), tests for pure logic (Tasks 1 and 3), new APK (Task 6).
- The spec's "Loading and failed states" are `PanelState` (Task 2).
- Money paths (`safeToSpend`, net worth lines) are copies of web logic pinned to the web tests' numbers; the backend is untouched, so the `backend` test suite and the advisor review in `CLAUDE.md` apply only if any backend file changes (none planned).
