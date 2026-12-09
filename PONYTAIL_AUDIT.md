# Ponytail Audit: over-engineering points

Status: `[ ]` pending, `[x]` done, `[-]` skipped (reason noted)

| # | Tag | Point | Path | Status |
|---|-----|-------|------|--------|
| 1 | delete | One-off prod data-fix scripts (fix_*, sync_*, migrate_user_*, generate_delta_sql) | backend/script/ | [x] |
| 2 | delete | Duplicate doc `app_flow_artifact.md` (same as APP_FLOW.md) | TechnichalDocument/ | [x] |
| 3 | delete | Three sources of schema truth (remote_schema.sql, schema.sql, migrations) | backend/database, backend/migrations | [x] |
| 4 | delete | `debug-ab13c3.log`, `repomix-output.xml` (2.4 MB) junk at root | repo root | [-] |
| 5 | delete | `databaseService.js` 1447-line god wrapper over 12 models | backend/src/service | [-] |
| 6 | yagni | `smsParseService` wraps `smsParserService` (confusing near-identical names) | backend/src/service | [x] |
| 7 | delete | Unused deps: `csv-parser`, `pdfkit-table`; `cross-env`; | backend/package.json | [x] partial |
| 8 | native | `json2csv` (alpha) -> small `toCsv` helper | reportController, userController | [x] |
| 9 | yagni | `resend` + `nodemailer`: two email transports | emailService.js | [x] partial |
| 10 | native | Self-referential `"ai-expense-tracker-monolith": "file:.."` dep | backend + frontend package.json | [x] |
| 11 | native | `next-themes` in a Vite app | frontend | [x] |
| 12 | native | `country-state-city`, `i18next-http-backend` | frontend | [x] partial |
| 13 | yagni | `colorette` (winston already colours) | backend/src/util/logger.js | [-] |
| 14 | yagni | `httpError` / `errorObject` / `AppError`: three error paths | backend/src/util | [x] |
| 15 | shrink | `quiker.js` grab-bag of passthroughs | backend/src/util/quiker.js | [-] |
| 16 | yagni | Radix single-use wrappers, `react-separator` (0 uses) | frontend/ui, package.json | [x] partial |
| 17 | shrink | 700+ line components, repeated Add*Popup boilerplate | frontend/src/features | [ ] |
| 18 | yagni | `web/` static site and `mobileapp/`: confirm still live | web/, mobileapp/ | [-] |
| 19 | delete | Swagger (`swagger-jsdoc`, `swagger-ui-express`, 399-line config) | backend/src/config/swagger.js | [-] |

Estimate: -3,000 lines, -7 deps.

## Notes per point
(Filled in as each point is explained and fixed.)

### Docs review (README, TESTING.md, TechnichalDocument/*) changed these verdicts
- #2 DONE: APP_FLOW.md and app_flow_artifact.md were byte-identical; removed the copy.
- #4 SKIP: both files are already gitignored (`*.log`, `repomix-output.xml`), so they are local-only, not repo bloat.
- #18 SKIP: TESTING.md lists web (React/Vite) and Expo mobile as core clients. `web/` is the static landing/privacy/terms site. Not dead.
- #19 SKIP (needs user decision): README and TRD list Swagger as the intended API documentation.
- #9 needs decision: TRD says "Dual integration Nodemailer & Resend" on purpose.
- #1 caution: `package.json` has npm scripts `db:sync-prod`, `db:compare-prod`, `db:migrate-prod` pointing at sync_user_to_prod.js and migrate_user_to_prod.js. Remove scripts together with files, and only if the user no longer needs them.
- #7/#8: TRD.md claims `pdfkit-table` and `json2csv` are used. `pdfkit-table` has 0 imports, so TRD is outdated; update TRD when removing.
- #1 DONE (partial): removed 6 one-off files (fix_accounts, fix_investment_cashflows .js/.sql, fix_zerodha_last_transfer, generate_delta_sql, sync_delta_user15.sql), ~530 lines. Kept sync_user_to_prod and migrate_user_to_prod because npm scripts use them; pending user decision.
- #3 DONE: audit was partly wrong. `schema.sql` (15 base tables) + numbered migrations is a valid baseline+incremental design: `db-migrate.js` runs schema.sql only on an empty DB, then applies migrations. Only `remote_schema.sql` was junk (0 bytes, referenced nowhere); removed it.
- #6 DONE: merged Gemini fallback into smsParserService (parse(sender, text, mode)); deleted smsParseService.js; smoke-tested regex parse.
- #7 partial: removed csv-parser, pdfkit-table. KEPT cross-env: user is on Windows, `NODE_ENV=x node` in npm scripts fails there; audit point was wrong. TRD.md still mentions PDFKit-Table (update later).
- #10 DONE: removed self-referential file:.. dep from backend and frontend; bcrypt loads, vite build passes.
- #8 DONE: new util/toCsv.js (8 lines) replaces json2csv in reportController + userController; output byte-identical on a test (quotes, commas, null, numbers). json2csv uninstalled. TRD.md still lists JSON2CSV; update docs later.
- #13 DONE: colorette replaced by node:util styleText (3-line paint helper) in logger.js; dep removed. Audit claim 'winston already colours' was wrong (it only colours level); styleText needs Node >= 20.12. Logger still loads after uninstall.
- #14 DONE: httpError has 230 uses in 23 files (kept as the one error entry point). errorObject.js (1 caller) folded into httpError.js; AppError.js (1 caller, upload.js) removed, upload filter now uses httpError so it returns the standard error shape (old AppError JSON dropped `message`, because Error.message is non-enumerable).
- #15 SKIP (user decision): quiker.js kept as is. It is a deliberate seam (tests jest.spyOn quiker.verifyToken etc.) and the user's learned pattern. Reverted my edit; countries-and-timezones restored.
- #13 REVERTED (user decision): colorette restored in logger.js and package.json.
- #16 DONE (partial): removed unused @radix-ui/react-separator; replaced Radix Progress with a plain div role=progressbar (same API, 2 callers), removed @radix-ui/react-progress. KEPT scroll-area, avatar, label, slot: they give custom scrollbars, image fallback, a11y and asChild, useful for the planned redesign. vite build passes.
- #11 DONE: sonner.jsx now uses the app's own ThemeContext useTheme (next-themes had no provider, so toasts followed OS theme, not app theme). Moved <Toaster/> inside <ThemeProvider> in App.jsx (required, else useTheme throws). Removed next-themes. vite build passes; toast theme not yet checked in browser.
- #12 DONE (partial): removed i18next-http-backend (translations are bundled via resources, no public/locales exists). KEPT country-state-city: gives per-country timezones, which Intl cannot; revisit in the Regional settings redesign.
- #9 DONE (partial, user decision): kept both Resend and Nodemailer (env-switch; Render needs HTTPS Resend, SMTP for local). Removed unused `fromAddress` variable in the Resend branch. Out of scope, note for a security pass: SMTP tls rejectUnauthorized:false.
- #5 ANALYSIS (no code changed): databaseService.js = 92 methods. 64 are one-line passthroughs to a model (~199 lines); 15 are transactional business logic (~783 lines: create/update/deleteTransaction, loans, onboarding, hardResetUser); 13 other logic (~260 lines: net worth, export, recurring). Used by 19 controllers/jobs/middleware + 10 test files that jest.spyOn(databaseService, ...) so the passthroughs are the mocking seam (same as quiker). Real cut available is small (~200 lines) and costs rewriting test mocks; the real smell is the 15 transactional methods living in a 'database' service instead of per-domain services. Recommendation: do not delete; at most rename/split by domain during redesign.
- #5 SKIP (user decision): databaseService stays. Revisit during redesign by splitting the 15 transactional methods into per-domain services.
- #1 FULLY DONE: also removed sync_user_to_prod.js and migrate_user_to_prod.js (~650 lines; migrate DELETEd all of a prod user's data with no confirmation) and the npm scripts db:sync-prod, db:compare-prod, db:migrate-prod. package.json is valid JSON; no references remain. Scripts remain in git history.
- DOCS: TRD.md updated (PDFKit-Table -> PDFKit, JSON2CSV -> util/toCsv.js). README, TESTING.md, other docs had no stale references.
