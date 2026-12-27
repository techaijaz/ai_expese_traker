# Android Settings page, phase 1: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Android app's Settings page match the web Settings page, card by card in the web order, plus the phone-only "SMS access" and "App lock" cards.

**Architecture:** Same pieces as the shell plan: `View`/`Text` screens from `theme.js` and `src/kit`, no navigation or form library. Each card is one file in `src/screens/Settings/`, loads and saves on its own, and fails alone. Rules with no UI in them are pure files tested with `node --test`.

**Tech Stack:** Expo 58, React Native 0.88, existing `api` wrapper (`src/api.js`), new: `expo-image-picker` (photo), `country-state-city` (the web's country and time zone data, JS only).

**Spec:** the approved mockup (Artifact "Capistat Android app: Dashboard and Settings mockup", boards 4 and 5), the user's words "exactly like the web Settings, plus SMS access and App lock", and `docs/superpowers/specs/2026-12-23-android-app-shell-design.md` (shell, theme, anti-goal: no screen shows SMS text). Web files to match: `frontend/src/features/settings/components/{Settings,SettingsParts,UserIdentity,RegionalSpecs,SystemMetrics,DataExport}.jsx`, `frontend/src/components/common/SharedComponents.jsx` (password modals), `frontend/src/schema/settingsSchema.jsx` (password rules), `frontend/src/utils/format.js`.

## Global Constraints

- Phase 1 cards, in this order: Profile, Region and format, System metrics, SMS access, App lock, Your data, Danger zone, then the Log out button. Phase 2 (Categories, People) and phase 3 (Look: theme, colour, language) are NOT built. The web's "Android app" card is not built.
- Light theme only, tokens from `src/theme.js`. Existing helpers to reuse: `Card`, `Section`, `Pill`, `Toggle`, `PanelState`, `Icon` (`src/kit`), `Button`, `Field` (`src/ui.js`), `LockCard`, `SmsCard`, `confirmLogout`.
- API unchanged. Calls: `GET /users/self-identification`, `PUT /user-settings`, `PUT /users/change-password` (`{ newPassword, oldPassword? }`), `PUT /users/avatar` (multipart field `avatar`, server limit 2 MB, JPEG/PNG/WebP/GIF), `GET /users/storage-stats`, `GET /accounts`, `GET /categories`, `GET /users/export?format=csv|json`, `POST /users/hard-reset` (`{ password }`), `DELETE /users/me` (`{ password }`), all through `api.request(method, path, body)`.
- Wording, option lists and values are the web's, verbatim (currency list, date formats, financial year, danger-zone texts, password dialog texts).
- Saving works like the web: a Region choice saves immediately and shows a short result message; a failure shows the server's message and leaves the old value.
- Password rule (web `createPasswordSchema`): at least 8 characters with lower case, upper case, a digit and one of `@$!%*?&#`; the new password differs from the current one; the confirmation matches.
- No SMS text, sender or amount is shown anywhere.
- Pure files must not import `react-native`. Tests are `*.test.mjs` in `mobileapp/src/`, added to the `test` script in `package.json`. Run: `cd mobileapp && npm test`.
- Commit only when the user asks. Never commit `mobileapp/eslint.config.js` or the root CSV. A new APK needs the user's yes before an EAS build.

## Builder's calls (decided here, not by the user)

- **Currency and date format take effect in the app.** Choosing a currency or date format changes how the Dashboard shows money and dates, like the web. This replaces the earlier "rupees only" shortcut. INR stays hand-written (identical output on the phone); other currencies use `Intl.NumberFormat('en-US', …)` as the web does, with the web's fallback.
- **Country and time zone data from `country-state-city`**, imported as `country-state-city/lib/country` only (same data as the web). Check the bundle size grows by a few hundred KB at most; if it is larger, report it before going on.
- **Fresh profile on opening Settings.** The saved sign-in can be old, so Settings calls `GET /users/self-identification` and merges the result into the saved user.
- **Drop-downs are bottom lists** (a `Modal`), with a search box only for Country.
- **Toasts are a short line under the changed row** (no toast library).
- Export tells the person "Export started. You will get an email shortly." (the API reply has no message the wrapper returns).

## Review Focus

- Wrong current password: the form shows "Incorrect current password" on that field and stays open; no crash.
- Offline while saving Region, password, photo, export, erase: a message, the old value stays, the buttons work again.
- A Google-only account (no password): "Set password" label, the Google hint, no "Current password" field; Erase and Delete first ask to set a password, then ask for it.
- Photo: picker cancelled, permission denied, a photo over 2 MB: a clear message and the old photo stays.
- Currency or date format changed: Dashboard cards show the new currency and date format without a restart; negative amounts keep their sign.
- Country changed: the time zone resets to that country's first zone and both are saved together, as on the web; a saved zone not in the country's list still shows.
- Erase data: the Dashboard reloads empty and Settings still works. Delete account: the person is signed out and returned to sign-in.
- Opening Settings with no network: cards show what the saved sign-in has and the failing ones say "Could not load … Try again".

---

### Task 1: Api: file upload and saving the user

**Files:**
- Modify: `mobileapp/src/api.js`, `mobileapp/src/api.test.mjs`

**Interfaces:**
- Produces:
  - `api.upload(path: string, formData: FormData, method = 'PUT'): Promise<data>`: same auth, refresh-on-401 and error rules as `request`, but sends `formData` as the body and does NOT set `Content-Type` (fetch adds the boundary).
  - `api.updateUser(patch: object): Promise<user>`: shallow-merges `patch` into the saved session user, saves it (same store key), returns the merged user. `patch.settings` is merged one level deeper. With no saved session it returns `null` and saves nothing.

- [ ] **Step 1: Write the failing tests** in `api.test.mjs` (follow its existing fake `fetch` and `store`): `upload sends the form with the bearer token and no content-type header`; `upload repeats once with a new token after a 401, like request`; `updateUser merges into the saved user and restore() returns it`; `updateUser merges settings one level deep and keeps other settings`; `updateUser with no session returns null`.
- [ ] **Step 2: Run** `cd mobileapp && npm test`. Expected: the five new tests FAIL (`api.upload is not a function`, `api.updateUser is not a function`).
- [ ] **Step 3: Implement** in `createApi`. Refactor `send` so the header/body building is shared: JSON when the body is plain, raw when `body instanceof FormData`. `request` keeps its signature; `upload` is `request` with the method passed through for FormData.
- [ ] **Step 4: Run** `cd mobileapp && npm test`. Expected: all PASS.
- [ ] **Step 5: Commit** (only if asked): `feat(mobile): api upload and updateUser`.

### Task 2: Region-aware money and dates

**Files:**
- Modify: `mobileapp/src/format.js`, `mobileapp/src/format.test.mjs`, `mobileapp/src/dashboardLogic.js` (`recentRow` uses `formatDate`), `mobileapp/src/dashboardLogic.test.mjs`
- Create: `mobileapp/src/regions.js`, `mobileapp/src/regions.test.mjs` (add to the `test` script)

**Interfaces:**
- Produces:
  - `format.js`: `setRegion({ currency?, dateFormat? })` (module state, defaults `INR` and `DD/MM/YYYY`; unknown values ignored); `formatAmount(amount, digits = 2, currency = current)`; `formatDate(value, format = current): string` for the five formats `DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`, `YYYY/MM/DD`, `DD-MM-YYYY`, using the same `parseDate` rule as `dashboardLogic` (a bare `YYYY-MM-DD` is that local day); an invalid date gives `''`.
  - `regions.js`: `CURRENCIES: [code, label][]` (INR (₹), USD ($), EUR (€), GBP (£), JPY (¥), AUD (A$), CAD (C$), SGD (S$), AED (د.إ), CNY (¥), in this order), `DATE_FORMATS: string[]` (the five), `FISCAL_YEARS: [value, label][]` (`['JAN-DEC','Jan - Dec']`, `['APR-MAR','Apr - Mar']`), `regionFrom(user): { currency, fiscalYear, dateFormat, country, timezone }` with the web's defaults (`INR`, `APR-MAR`, `DD/MM/YYYY`, country `IN`, timezone `UTC`, using `user.settings` then `user.country` / `user.timezone`).

- [ ] **Step 1: Write the failing tests.** `format.test.mjs`: after `setRegion({ currency: 'USD' })`, `formatAmount(1234.5)` is `$1,234.50`; `setRegion({ currency: 'EUR' })` gives `€1,234.50`; `formatAmount(5, 2, 'INR')` is `₹5.00` whatever the current currency; `setRegion({ currency: 'XXX' })` is ignored; `formatDate('2026-12-01', 'MM/DD/YYYY')` is `12/01/2026`; `'YYYY-MM-DD'` gives `2026-12-01`; `'DD-MM-YYYY'` gives `01-12-2026`; `formatDate('nope')` is `''`. Keep the existing INR tests passing (reset region in each test with `setRegion({ currency: 'INR', dateFormat: 'DD/MM/YYYY' })`). `dashboardLogic.test.mjs`: with `setRegion({ dateFormat: 'YYYY-MM-DD' })` `recentRow(...).about` ends with `2026-12-01`. `regions.test.mjs`: `regionFrom({})` gives the defaults; `regionFrom({ country: 'AE', timezone: 'Asia/Dubai', settings: { currency: 'AED', fiscalYear: 'JAN-DEC', dateFormat: 'YYYY/MM/DD' } })` gives those values; the currency list has 10 entries starting with INR.
- [ ] **Step 2: Run** `cd mobileapp && npm test`. Expected: new tests FAIL (`setRegion` / `formatDate` / `regions.js` missing).
- [ ] **Step 3: Implement** as in Interfaces. INR path unchanged; other currencies use `Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits })` inside try/catch with the web's fallback (`symbol + toFixed`). Update `recentRow` to call `formatDate(txn.date)` instead of its own DD/MM/YYYY code.
- [ ] **Step 4: Run** `cd mobileapp && npm test`. Expected: all PASS.
- [ ] **Step 5: Commit** (only if asked): `feat(mobile): currency and date format follow the user's region`.

### Task 3: Settings building blocks

**Files:**
- Create: `mobileapp/src/kit/settings.js` (exports `SettingsCard`, `SettingRow`, `Segmented`, `PickerSheet`, `Notice`)
- Modify: `mobileapp/src/kit/index.js` (re-export)

**Interfaces:**
- Produces:
  - `<SettingsCard title danger>{children}</SettingsCard>`: a `Card` with the `h t` title; `danger` gives the red border of the mockup.
  - `<SettingRow label hint>{control}</SettingRow>`: label and hint on the left, control on the right, a top border except for the first row.
  - `<Segmented value options onChange />` with `options: [key, label][]`, the pill group of the mockup (selected: accent background, white text).
  - `<PickerSheet title value options onChange searchable disabled />`: a pill showing the current label with a chevron; tapping opens a bottom sheet `Modal` with the options, the current one ticked in accent; `searchable` adds a search box that filters by label; choosing calls `onChange(value)` and closes. `options: { value, label }[]`.
  - `<Notice text tone />`: one small line (`'ok'` green, `'error'` red), nothing when `text` is empty.

- [ ] **Step 1: Write** the components with styles from `theme.js` matching boards 4 and 5 of the mockup (row rhythm 12 px, pill height 40, sheet radius 26 on top).
- [ ] **Step 2: Run** `cd mobileapp && npm run lint` and `npx expo export --platform android --output-dir <scratchpad>/bundle`. Expected: no new lint errors in the new file; the export compiles. Delete the export folder afterwards.
- [ ] **Step 3: Commit** (only if asked): `feat(mobile): settings building blocks`.

### Task 4: Profile card (name, photo, password)

**Files:**
- Create: `mobileapp/src/passwordRules.js`, `mobileapp/src/passwordRules.test.mjs` (add to `test` script), `mobileapp/src/screens/Settings/ProfileCard.js`
- Modify: `mobileapp/package.json` (`npx expo install expo-image-picker`), `mobileapp/app.json` (the plugin entry `expo-image-picker` if the install asks for it)

**Interfaces:**
- Consumes: Task 1 `api.upload`, `api.updateUser`; `SettingsCard`, `Field`, `Button`.
- Produces:
  - `passwordRules.js`: `checkPassword({ current, next, confirm }, { google }): { current?: string, next?: string, confirm?: string }`, the web's messages: `Current password is required` / `Required min. 8 characters` (current, not Google), `New password is required`, `Min. 8 characters required`, `Must have uppercase, lowercase, number & special char`, `Must be different from current`, `Please confirm your password`, `Passwords do not match`. Empty object means valid.
  - `avatarUrl(avatar: string | null | undefined, apiUrl: string): string | null`: an `http` value as is; otherwise the API origin (API_URL without `/api/v1`) + `/` + the path without a leading slash.
  - `ProfileCard({ user, onUser })`: avatar (photo or initials, as `TopBar`), full name, email, buttons "Change photo" and "Change password" (label "Set password" when `!user.hasPassword && user.googleId`, with the Google hint "You sign in with Google. Set a password to erase data or delete your account."). Change password opens the form of mockup board 5 (B) under the card; "Save password" calls `PUT /users/change-password` with `{ newPassword, oldPassword }` (oldPassword only when the user has a password), then `api.updateUser({ hasPassword: 1 })`, closes the form and shows `Password updated successfully!`. A server message containing "current password" shows `Incorrect current password` on the current field. Change photo: `expo-image-picker` `launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.5 })`, then `api.upload('/users/avatar', form)` with `form.append('avatar', { uri, name: 'avatar.jpg', type: 'image/jpeg' })`, then `api.updateUser({ avatar })`. The lock must not trigger while the picker is open: wrap the call in `withoutLock` from `src/lock.js`, like the SMS permission request.

- [ ] **Step 1: Write the failing tests** `passwordRules.test.mjs`: valid new password `Abcdef1!` with matching confirm and a different current gives `{}`; `abcdefg1!` fails with the uppercase message; `Abc1!` fails `Min. 8 characters required`; same as current fails `Must be different from current`; confirm mismatch fails `Passwords do not match`; with `{ google: true }` an empty current is fine; `avatarUrl('uploads/avatars/a.jpg', 'https://app.capistat.com/api/v1')` is `https://app.capistat.com/uploads/avatars/a.jpg`; `avatarUrl('https://x/y.png', …)` is returned unchanged; `avatarUrl(null, …)` is `null`.
- [ ] **Step 2: Run** `cd mobileapp && npm test`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `passwordRules.js`, then install the picker, then `ProfileCard.js` as described.
- [ ] **Step 4: Run** `cd mobileapp && npm test` and `npm run lint`. Expected: PASS; no new lint errors.
- [ ] **Step 5: Commit** (only if asked): `feat(mobile): Settings profile card with photo and password`.

### Task 5: Region and format card

**Files:**
- Create: `mobileapp/src/screens/Settings/RegionCard.js`
- Modify: `mobileapp/package.json` (`country-state-city`)

**Interfaces:**
- Consumes: Task 1 `api.updateUser`; Task 2 `regionFrom`, `CURRENCIES`, `DATE_FORMATS`, `FISCAL_YEARS`, `setRegion`; Task 3 `SettingsCard`, `SettingRow`, `PickerSheet`, `Notice`.
- Produces: `RegionCard({ user, onUser })` with rows Currency, Date format, Financial year, Country, Time zone, in this order. Each choice calls `PUT /user-settings` with the full payload `{ currency, fiscalYear, dateFormat, country, timezone, ...change }` (as the web does), then `api.updateUser({ settings: reply, country, timezone })`, `setRegion({ currency, dateFormat })`, and shows `Preferences updated!`; failure shows the server message or `Failed to save preferences`. Country labels are `flag + name`; choosing a country sets the time zone to that country's first `zoneName` (or `UTC`) and saves both. Time zone options come from the chosen country, with the saved zone added when it is not in the list; option label is `gmtOffsetName zoneName`. While saving, the pickers are disabled.

- [ ] **Step 1: Write** the card as specified. Take the web's `RegionalSpecs.jsx` as the reference for the payload and the country/time zone rule.
- [ ] **Step 2: Run** `cd mobileapp && npm run lint`, then `npx expo export --platform android --output-dir <scratchpad>/bundle` and compare the bundle size with the previous export. Expected: compiles; report the size change.
- [ ] **Step 3: Commit** (only if asked): `feat(mobile): Settings region and format card`.

### Task 6: System metrics and Your data cards

**Files:**
- Create: `mobileapp/src/screens/Settings/MetricsCard.js`, `mobileapp/src/screens/Settings/DataCard.js`, `mobileapp/src/metrics.js`, `mobileapp/src/metrics.test.mjs` (add to `test` script)

**Interfaces:**
- Produces:
  - `metrics.js`: `categoryCount(grouped: object | array | null): number` (sum of the list lengths of an object of lists, or the length of an array; `0` for anything else); `lastSignIn(value, dateFormat): string` → `"<formatDate>, HH:mm"` from Task 2's `formatDate` and the local time, `''` for a missing or invalid value.
  - `MetricsCard({ user })`: four tiles (Transactions, Accounts, Categories, People) from `GET /users/storage-stats` (`transactions`, `parties`), `GET /accounts` (length) and `GET /categories` (`categoryCount(data.grouped || data)`); a tile whose call failed shows `–`; and the line `Previous sign in: <lastSignIn(user.lastLoginAt)>` when present.
  - `DataCard()`: rows "Spreadsheet (CSV)" and "Full copy (JSON)", hint "Emailed to you as a ZIP file", each with a "Download" button that calls `GET /users/export?format=csv|json`, shows a busy state, then `Export started. You will get an email shortly.` or the error message.

- [ ] **Step 1: Write the failing tests** `metrics.test.mjs`: `categoryCount({ expense: [1, 2], income: [3] })` is 3; `categoryCount([1, 2])` is 2; `categoryCount(null)` and `categoryCount('x')` are 0; `lastSignIn('2026-12-22T16:10:00', 'DD/MM/YYYY')` is `22/12/2026, 16:10`; `lastSignIn(null, …)` is `''`.
- [ ] **Step 2: Run** `cd mobileapp && npm test`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `metrics.js`, then the two cards.
- [ ] **Step 4: Run** `cd mobileapp && npm test` and `npm run lint`. Expected: PASS; no new lint errors.
- [ ] **Step 5: Commit** (only if asked): `feat(mobile): Settings metrics and data export cards`.

### Task 7: Danger zone

**Files:**
- Create: `mobileapp/src/screens/Settings/PasswordDialog.js`, `mobileapp/src/screens/Settings/DangerCard.js`

**Interfaces:**
- Consumes: Task 1 `api`; Task 4 `checkPassword` (for the set-password dialog); `SettingsCard`, `SettingRow`, `Field`.
- Produces:
  - `PasswordDialog({ title, text, confirmLabel, danger, onConfirm(password): Promise, onCancel })`: a centred `Modal` card (mockup board 5 C): title, text, one password field "Password", buttons Cancel and the confirm button (red when `danger`); shows `Please enter your password` when empty; keeps the dialog open and shows the error message when `onConfirm` throws; busy state while waiting.
  - `DangerCard({ user, onUser, onErased, onDeleted })`: rows "Erase all data" (hint "Removes accounts, entries, categories and people. Your login stays.", button "Erase data") and "Delete account" (hint "Removes your login and everything in it. This cannot be undone.", button "Delete account"), outlined red. Both first check `user.hasPassword`; without one, a set-password dialog (new password and confirm, the rules of Task 4, `PUT /users/change-password` `{ newPassword }`, then `api.updateUser({ hasPassword: 1 })`) comes first and the original action's dialog follows. Erase: texts and `confirmLabel` "Execute Purge" from the web's `Settings.jsx`; calls `POST /users/hard-reset` `{ password }`, then `onErased()`. Delete: confirm label "Delete my account"; calls `DELETE /users/me` `{ password }`, then `onDeleted()`. Wrong password shows the server's message.

- [ ] **Step 1: Write** the dialog and card, copying the web's dialog texts from `Settings.jsx` and `SharedComponents.jsx`.
- [ ] **Step 2: Run** `cd mobileapp && npm run lint` and the export compile check. Expected: no new lint errors; compiles.
- [ ] **Step 3: Commit** (only if asked): `feat(mobile): Settings danger zone`.

### Task 8: Assemble the page and wire the user

**Files:**
- Modify: `mobileapp/src/screens/Settings.js` (becomes the assembly of the cards), `mobileapp/src/shell/Shell.js`, `mobileapp/src/shell/TopBar.js`, `mobileapp/App.js`

**Interfaces:**
- Consumes: Tasks 1 to 7.
- Produces: `Settings({ user, onUser, lock, onLockChange, onLogout, onErased, onDeleted })` rendering, in this order: `ProfileCard`, `RegionCard`, `MetricsCard`, the existing SMS access card (unchanged), `LockCard`, `DataCard`, `DangerCard`, then the Log out button. On mount (and when the app returns to the foreground) it calls `GET /users/self-identification`, then `api.updateUser(fresh)` and `onUser(merged)`; on failure it keeps the saved user and shows nothing extra. `App.js` keeps `user` in state, passes `onUser` to `Shell`, calls `setRegion(regionFrom(user))` whenever `user` changes (so the Dashboard formats from the first screen), and passes `onErased` (Shell remounts the page: bump a `key`, back to Dashboard) and `onDeleted` (`api.logout` path, then back to sign-in). `TopBar` shows the avatar photo when `avatarUrl(user.avatar)` exists, initials otherwise.

- [ ] **Step 1: Move** the SMS access block out of `Settings.js` into `src/screens/Settings/SmsAccessCard.js` unchanged, then assemble the page as above.
- [ ] **Step 2: Run** `cd mobileapp && npm test`, `npm run lint`, and the export compile check. Expected: all tests PASS; no new lint errors beyond the known ones; the bundle compiles.
- [ ] **Step 3: Commit** (only if asked): `feat(mobile): Settings page like the web`.

### Task 9: New APK and check on the phone

- [ ] **Step 1: Ask the user** before the EAS build ("Kya main preview APK build chala doon?"). Do not build without a yes.
- [ ] **Step 2: Build** `cd mobileapp && npx --yes eas-cli build --profile preview --platform android --non-interactive --json`; when finished, download the APK, check it is a valid zip containing `com.capistat.app`, copy it to `frontend/public/downloads/capistat.apk`.
- [ ] **Step 3: Ask the user** before committing, pushing and deploying the frontend (the APK is the only thing that changes on production).
- [ ] **Step 4: Hand the user the Review Focus list** to try on the phone; report anything not checked.

---

## Self-review notes

- Coverage: every phase 1 card of the approved mockup has a task (Profile T4, Region T5, Metrics and Data T6, Danger T7, SMS and App lock kept in T8); money and date format effect T2; fresh user T8.
- Types: `api.updateUser` (T1) is used by T4, T5, T7, T8; `formatDate` and `setRegion` (T2) by T5, T6, T8; `checkPassword` (T4) by T7.
- Phase 2 and 3 are out of scope here and need their own plan.
