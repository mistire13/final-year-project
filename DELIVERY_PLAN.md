# Delivery plan

## Arduino and web communication — 24 November 2026

- [x] Compare `STATUS`, `SCAN`, `ENROLL`, `CANCEL` and response formats with the existing Arduino sketch.
- [x] Fix stream cleanup so the same serial port can be disconnected and reopened, validate reported sensor capacity, handle multiple previously authorized ports safely, and provide HTTPS/localhost troubleshooting.
- [x] Let enrollment try another database- and sensor-free slot when the sensor reports a slot occupied. Protect uncertain enrollment outcomes from automatic retry or deletion.
- [x] Add an enrollment action to guardian verification for active authorized guardians and clarify that a scan suggests a guardian for a separate manual identity check.
- [x] Test serial communication with simulated Web Serial streams, including handshake, prompts, scan match/no-match, enrollment, capacity, disconnect and reconnect. Twelve tests passed. Fifteen backend registration, subscription and pickup tests passed; TypeScript and production web build passed. The enrollment dialog was inspected in a disposable browser fixture.
- [ ] Connect the actual Arduino/R307S and verify the browser permission prompt, status, enrollment and scan with a consenting adult. The user reported the scanner unavailable during this review. A previous read-only serial status check succeeded, but this change has not been tested on the hardware.
- [ ] Implement and test the authenticated scanner bridge before recording fingerprint-verified pickup. The current scanner lookup remains advisory and staff must complete manual identity verification.

## Fingerprint security hardening — 24 November 2026

- [x] Reject new raw biometric reference/template submissions; accept bounded scanner slot metadata only. Existing stored records are not deleted.
- [x] Parse old numeric and current JSON slot records consistently for allocation, collision checks and guardian suggestions. An inactive guardian's active sensor slot still counts when detecting an ambiguous match.
- [x] Require the enrolling administrator to remain active and in the correct daycare at the time of the transaction.
- [x] Limit scanner lookup attempts per authenticated staff account without blocking the manual pickup path.
- [x] Verify the enrollment, ambiguity, rate-limit, tenant, subscription and pickup regressions: 21 backend tests and 6 frontend serial tests passed using disposable test databases and a local test server.
- [ ] Complete the authenticated scanner bridge and real-device end-to-end checks described below. Lookup rate limits are process-local; a shared store is required if the backend runs multiple instances.

## Fingerprint workflow on Standard and Plus

- [x] Restore the previous Arduino/R307S scan as an optional way to select a possible guardian on both plans; preserve existing enrollment records.
- [x] Require staff to independently confirm the adult's identity and record the check. A browser-submitted slot is only a hint and cannot authorize checkout. The resulting pickup is recorded as manual, not as a verified biometric event.
- [x] Check Standard and Plus candidate lookup, unknown or wrong-child slots, conflicting slot records, revoked guardians, and rejection of forged biometric checkout. Test the manual pickup in a disposable browser workspace.
- [ ] Implement the authenticated scanner bridge, pairing and scanner-specific binding, fresh one-use pickup requests, and revocation/replay/replacement protections described below. Only then consider enabling verified biometric checkout.
- [ ] Test a consenting adult's enrolled finger, then perform end-to-end device and browser tests on both plans. A prior read-only hardware status check succeeded on COM4; no real finger was scanned for this change.

## Plus fingerprint and front-desk review — 24 November 2026

- [x] Trace Arduino/R307S serial handling, enrollment, pickup, role boundaries, and Plus capabilities.
- [x] Fix lost serial responses, stale timeout listeners, incorrect ready states, scanner readiness handshake, invalid match/enrollment responses and disconnect behavior; remove simulated-success controls from live flows.
- [x] Prevent conflicting guardian assignments using the slot_id enrollment path, including concurrent writes. Do not offer destructive slot deletion based solely on an occupied response. Legacy arbitrary reference_data remains unsuitable as trusted device evidence.
- [x] Block biometric verification and biometric checkout while scanner messages are unauthenticated. Slot lookup returns only a guardian suggestion and requires an explicit manual identity check.
- [x] Run serial, child-safety, front-desk, Plus feature and TypeScript checks. Plus regression suite: 20 passed; serial suite: 6 passed; targeted biometric, registration, child-safety, pickup and Plus-access tests: 19 passed. A further biometric test covers concurrent slots and the HTTP pickup check requires explicit identity confirmation.
- [ ] Integrate a provisioned, authenticated scanner provider with device-specific slot binding, fresh challenge/response and one-use server-verified proof bound to daycare, child, guardian and pickup transaction; add revocation, replay, device replacement and concurrent-use tests before enabling fingerprint pickup.
- [ ] With the actual R307S and Arduino connected, validate enrollment, occupied slots, matching/nonmatching fingers, disconnection, cancellation and recovery. Read-only hardware check passed on COM4: the Arduino returned `ANKELBA_FINGERPRINT 1` and the sensor reported ready. No enrollment, finger scan, or deletion was performed. The frontend currently allocates within slots 1–300 even though this sensor reported capacity 1000.
- [ ] Complete browser end-to-end tests with the trusted provider, then deploy the reviewed frontend and backend together. Manual identity check remains the current pickup path.

## Registration and report photos — 24 November 2026

- [x] Review the existing report and enrollment implementations against the supplied paper form.
- [x] Support one optional picture for each midday or end-of-day report, prevent saving during image processing, validate pictures, and ensure missing migrations cannot silently discard them.
- [x] Extend registration with child preferred name; parent/guardian address and marital status; a second parent/guardian and picture; two pickup contacts; registration/start dates and office notes. Pickup authorization remains separate.
- [x] Save and retrieve the child and parent pictures and registration fields; prevent submission while uploads are processing.
- [x] Test migrations, enrollment and report persistence, access boundaries, and inspect the registration form. See limits below.

Verification: TypeScript compilation and a production web export passed. Five upload-processing tests and six PostgreSQL registration/report regression tests passed using disposable databases. The database tests cover both report sessions, optional picture retrieval by the linked parent, access isolation, enrollment rollback, parent/child/second-parent portraits, registration details and the report monitor. The real admin registration form was inspected against the paper form in a disposable fixture. This did not exercise end-to-end submission of every field through the browser, or rendering on a physical parent device. The second parent's details are registration information only: no second login or pickup authorization is created automatically. Migration 063 (daily reports) and migration 064 (registration details) must be applied to the target database before release.

Updated 24 November 2026. This addition covers shop item pictures; existing unrelated work remains in progress separately.

## Shop item picture uploads

- [x] Inspect add/edit forms, image processing, API validation, storage, and product display.
  - The current form already uses ImageDropzone and stores its data URL in products.image_url. Portal, parent store, and cart read that field.
  - Gaps: optional URL entry remains visible, invalid files fail silently, failed image decoding falls back to unprocessed content, and Save is available during processing.
- [x] Make shop picture selection upload-only, with preview, replacement, removal, and format/size guidance.
- [x] Reject unsupported, corrupt, or oversized files with visible errors. Preserve the previous picture after a failed replacement.
- [x] Block form submission while files are processing, then submit the completed image value.
- [x] Validate bounded image data on product create/update while preserving existing HTTP(S) pictures.
- [x] Verify upload processing and product create/read/replace/remove behavior, including tenant isolation and stale edits.
- [x] Run TypeScript and production web build; record passed checks and any remaining verification limits.

Acceptance: an administrator can add or edit a shop item using a local picture without entering a URL. Saving retains that picture; replacement and removal persist; bad input produces a useful error.

## Verification results

- PASS: `cd frontend; node --test scripts/image-upload.test.cjs` — 5 tests covering resize, encoding, transparency format, dimensions, unsupported/empty/oversized inputs, read/decode/canvas failures, and document-only PDF support.
- PASS: `cd backend; node --require ./scripts/helpers/strict-test-environment.cjs --test scripts/shop-product-images.test.cjs` — 3 tests covering API schemas and actual PostgreSQL create/list/replace/remove, omitted-image preservation, cross-daycare isolation, and stale-version rejection. Uses a generated disposable database, never application records. Local database access required an approved sandbox escalation.
- PASS: Browser acceptance through the actual admin form and API using the existing disposable Plus fixture: upload a local JPG; save and reload; confirm the image decoded and displayed; reject an unsupported replacement while retaining the existing picture; replace, save and reload; remove, save and reload. The shop form has no URL entry. Screenshot: `tmp/shop-upload-form.jpg`.
- PASS: `cd frontend; node node_modules/expo/bin/cli export -p web --output-dir ../tmp/shop-upload-web` — production web export. The default export directory encountered a pre-existing filesystem permission failure; a fresh output directory succeeded. Expo warns that the installed Node 22.11.0 is below its supported minimum 22.13.0.
- NOT CLEAN: `cd frontend; node node_modules/typescript/bin/tsc --noEmit` — five errors outside the shop changes: unsupported Button `title` props in BiometricModals and PickupVerification, two super-admin role-filter type errors in SuperAdmin, and a blue badge tone mismatch in FullDailyReportScreen. No shop/upload TypeScript errors were reported.
- Scope limit: no deployment or physical-device test was performed. Parent store/cart already consume `image_url`; their rendering paths were reviewed in source. Browser acceptance used the admin portal.

## Follow-up plan

- [x] Resolve the five existing TypeScript errors in their respective biometric, pickup, operator, and daily-report work.
- [x] Rerun the full TypeScript check after those fixes.
- [ ] Verify uploaded product pictures on a physical parent device before release.
- [ ] Deploy the frontend and backend together through the project's normal release process.

## Bilingual English & Amharic Localization — 27 November 2026

- [x] Implement full English (`en`) and natural everyday Amharic (`am`) localization across the Parent Mobile App, Public Landing & Pricing pages, Daycare Admin & Staff Portal, and Platform Super Admin Console, preserving `Menbere` + `Quicksand` typography and strict session isolation (`ankelba_auth_token`, `ankelba_portal_token`, `ankelba_operator_token`).
- [x] Remove all active Afaan Oromo (`om`) UI strings, dictionary files, backend catalogs, and database constraint allowances (`065_user_preferred_language.js`, `066_remove_oromic_language.js`).
- [x] Localize backend user-facing notifications and emails (`backend/src/i18n/messages.js`), covering `/api/ai/guide` (`language` parameter & `Accept-Language`), `PATCH /api/auth/language`, push notifications (`push-worker.js`), auth/recovery emails (`auth-codes.js`, `account-recovery`), transactional daycare notices (`email/worker.js`), Plus billing reminders (`billing-automation/worker.js`), and subscription expiry/recovery notices (`subscription-reminders.js`, `subscription-payments.service.js`).
- [x] Verify localization parity and Oromo exclusion: `cd frontend; npx tsc --noEmit` (0 errors), `frontend/scripts/*.test.cjs` (25/25 passed, including `i18n-completeness.test.cjs` 4/4), and `backend/scripts/multilingual-ai-and-notifications.test.cjs`, `email-delivery.test.cjs`, `plus-billing-automation.test.cjs`, `subscription-reminders.test.cjs`, and `push-notifications.test.cjs` (22/22 passed).

## Sectioned Daily Reports, Meal Photos & Parent Auth Updates — 28 November 2026

- [x] Add `067_report_meal_photos.js` migration (`report_meals.photo_url`) and update `reports.validator.js` and `reports.service.js` to accept and return optional validated photos on each meal (`breakfast`, `morning_snack`, `lunch`, `afternoon_snack`, `dinner`) plus a lightweight `has_photos` indicator on report history summaries.
- [x] Restructure daily report composition across Web (`CaregiverPages.web.tsx`) and Mobile (`NativeDailyReport.tsx`, `reportDraft.ts`) into three clear sections: **1. Foods & Meals** (Breakfast, Lunch & Afternoon Snack with individual photo uploads), **2. Activities & Play** (with optional activity photo upload), and **3. Care Notes**.
- [x] Keep Parent summary feeds (`HomeScreen.tsx`, `ReportsScreen.tsx`) uncluttered while updating `FullDailyReportScreen.tsx` to display per-meal and activity photos with a full-screen tap-to-zoom preview modal.
- [x] Remove the Staff Sign In link from the Parent App welcome screen (`SplashScreen.tsx`), keeping Sign In as the primary button and intro/access as secondary (aligned with `OnboardingScreen.tsx`).
- [x] Update `getApiBaseUrl()` in `frontend/src/utils/host.ts` so mobile Expo Go automatically resolves Metro's LAN host IP when `EXPO_PUBLIC_API_URL` uses `localhost`, and document dual Backend + `npx expo start` startup in `.agents/rules/dev_servers.md`.
- [x] Verify report persistence, meal photos, and TypeScript safety: `cd backend; npm run migrate` (applied `067`), `node --test scripts/native-report-flow.test.cjs scripts/phase5-reports-health-metrics.test.cjs` (5/5 passed), and `cd frontend; npx tsc --noEmit` (0 errors).
- [ ] Perform physical-device Expo Go QA on meal photo uploads and full-screen gallery viewing prior to production deployment.
