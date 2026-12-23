# Android app shell: Dashboard, Settings and navigation

Status: draft for approval. Date: 2026-12-23.

## Intent

The Android app (`mobileapp/`, Expo and React Native) will replace the PWA over time. It moves
over one page at a time. Today it has a login screen and one home screen that holds the SMS
permission, app lock, a server check and log out. This piece gives it the permanent frame the
other pages will drop into, plus the first two pages:

- the app shell: top bar, bottom bar and the "More" side panel, matching the web app;
- **Dashboard** as the screen after login, matching the web dashboard;
- **Settings**, which takes over what the home screen holds today.

The person who owns the product wants the app to look and behave exactly like the PWA, to stay
light, and to reuse as much code as possible. Design and behaviour matching come first.

An approved mockup exists (Artifact "Capistat Android app: Dashboard and Settings mockup"):
three screens, Dashboard, Settings and More.

## Goals

1. After login the app opens the Dashboard, with the same cards in the same order as the web
   dashboard: net worth, pay next, safe to spend, this month, budgets, where it went, recent.
   The data comes from the same API calls the web page makes.
2. One top bar, one bottom bar (Dashboard, Transactions, a raised "+", Accounts, More) and one
   More panel, each built once. The bottom bar and the More panel are both generated from a
   single navigation list. Adding a page later means adding one entry and one screen.
3. Pages that are not built yet appear in the bar and panel, marked "Soon" in the panel, and do
   nothing when tapped.
4. Settings holds: SMS access (allow button or "Allowed", the automatic-entry switch, "Send a
   test message", "Open battery settings" when needed), App lock, and Log out.
5. Same colours, fonts, card shape and icons as the web light theme.
6. Light: one new native dependency at most, no navigation library, no UI kit.

## Non-goals

- Dark theme, accent colour picker and the avatar menu. Light theme only for now.
- Any page other than Dashboard and Settings.
- Behaviour behind the bell, the AI assistant button, the avatar and the "+" button. They are
  drawn as on the web and do nothing yet.
- A period picker with custom ranges. The Dashboard shows "This month" first.

## Anti-goals

- A screen that lists or shows SMS text, senders or amounts. SMS capture stays silent and
  background. The "Recent messages" list and the "Server" card of the old home screen are removed.
- Rewriting the login, app lock or native SMS code. They move, they are not redone.
- Anything heavy: no navigation library, no component library, no state-management library.

## Constraints

- React Native 0.88 and Expo 58 with a development client. Any new native dependency needs a new
  APK. A new APK is needed anyway: it also carries the Union Bank SMS filter fix.
- The existing API and its auth are unchanged. Money and numbers must match the web exactly, so
  calculations are not re-invented.
- The repository has no shared package between `frontend/` and `mobileapp/`.

## Approaches considered

- **A. Native screens with a small shared UI set (chosen).** Components are written once
  (Card, Row, Pill, Switch, Button, Icon) from `View` and `Text` with one theme file, and every
  screen is built from them. Matches the web look and behaviour, lightest runtime, each new page
  costs only its own content.
- B. Show the PWA in a WebView. Least code, but it is not a native app, is slower, and the phone
  features (SMS, lock, battery) would sit awkwardly beside it. Rejected.
- C. Share all UI code with the web through react-native-web. Most sharing, but it forces large
  changes to a working web app. Rejected.

## Design

### Files (all under `mobileapp/src/`)

- `theme.js`: colours, radii, fonts and spacing, copied from the web light theme
  (`frontend/src/index.css`). The single source for every style value.
- `ui/`: `Card`, `Row`, `Pill`, `Switch`, `Button`, `Icon`, `Section`, `Loading and failed`
  states. Pure presentation, no data fetching.
- `shell/nav.js`: the navigation list, one object per page with `key`, `label`, `icon`, `section`
  (none, Money, Insights, Administration), `ready` and `adminOnly`.
- `shell/Shell.js`: top bar, bottom bar and More panel. Holds the open page in state. Tapping an
  item that is not `ready` does nothing. The Administration section shows only for an admin user.
- `screens/Dashboard/`: one file per card, each loading its own data and showing its own loading
  and "Could not load X. Try again" state, like the web `Panel`.
- `screens/Settings.js`: SMS access, App lock, Log out. Uses the existing `SmsCard` (without its
  message list) and `LockCard`.
- `format.js` and pure helpers: money in the user's format, "in N days", and the net worth lines.

### Navigation

No library. `Shell.js` keeps the current page key in state and renders the matching screen. The
back button of the phone returns to Dashboard, then exits. If deep links or a page stack become
necessary later, a library can be added then.

### Dashboard data

The same calls as `frontend/src/features/dashboard/components/Dashboard.jsx`: `/accounts`,
`/reports/overview`, `/reports/categories`, `/net-worth`, `/reports/recent`,
`/reports/upcoming`, `/budget/performance`. Each card calls only what it needs and fails alone.

### Settings

- SMS access keeps today's behaviour: permission request, the "restricted settings" hint when
  the request is blocked, the on/off switch, test message, battery shortcut.
- App lock keeps today's behaviour.
- Log out asks first, as today.
- Removed from the old home screen: the message history list, the Server card, and the "Open
  Capistat on the web" button.

### Reuse between web and app

Shared look: one theme file mirrors the web tokens. Shared logic: pure functions with no `div`
or `View` in them can be shared. The plan's first task decides how (see "Left to the builder").

### Icons

The same icons as the web (lucide). One new dependency for drawing them, `react-native-svg`,
which the budget rings also need. Import only the icons used.

## Testing

- Pure logic (formatting, nav list rules) with `node --test`, as the app does today.
- Each screen checked by eye on a device or emulator against the mockup. No snapshot tests.
- The existing tests (api, lock, SMS filter) keep passing.

## Left to the builder

- How to share pure logic between `frontend/` and `mobileapp/`: a `shared/` folder that Metro
  is told to watch, or a small copy where the function is tiny. Check that Metro can import it
  before relying on it. A copy is acceptable for a function under about ten lines.
- Which currency and number format to use if the user's web settings are not on the server. Start
  with rupees in the Indian grouping the web uses.
- Pull-to-refresh and refresh on returning to the app. Start with refresh on returning.
- The exact icon set to import and the mapping from the web's `lucide-react` names.

## Order of work (for the plan)

1. Theme, UI set, nav list, shell with Settings (moves today's home content; checks that nothing
   in login, lock and SMS regressed).
2. Dashboard cards, one at a time, comparing each with the web.
3. New APK (preview build), install, check against the mockup.
