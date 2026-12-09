# Pickup workflow — current implementation

This workflow supersedes the fingerprint-only blocking described in the earlier correction review. The R307S is available for lookup followed by staff photo confirmation. No database migration is required for this change.

## Fingerprint and registered photo

1. Staff open the pickup dialog and scan the adult's enrolled finger.
2. The authorized lookup returns the guardian's name, relationship and registered photo, plus the child details. The popup displays guardian and child photos from their actual records.
3. Staff compare the person at the desk with the registered guardian photo and explicitly confirm the match. Confirmation stays disabled until the guardian image loads. Missing or broken images use a neutral placeholder and require the manual ID path.
4. POST `/api/portal/checkout` uses `method: "biometric"`, the guardian and child identifiers, `slot_id`, `identity_confirmed: true`, `photo_confirmed: true`, and the `photo_revision` returned by lookup. Browser scores are not accepted.
5. The server locks the child, rechecks current staff scope and guardian authorization, requires the registered photo and matching revision, and verifies unique active slot ownership in the daycare. A changed photo requires another lookup and review. The photo revision hashes the stored photo value; it does not detect external changes to the bytes behind an unchanged remote image URL.
6. Checkout, verification and audit are saved transactionally. The audit records `identity_check: staff_photo_confirmation`, the photo revision, reported slot and `evidence_source: browser_reported_scanner`. The existing `biometric` method means fingerprint-assisted staff confirmation, not cryptographically authenticated capture.
7. Only after a successful save does the dialog display its animated confirmation. A Done button dismisses it. Save errors keep the dialog open; repeated/concurrent release attempts cannot create another checkout for the same attendance state. Reduced-motion settings suppress the animation.

## Manual ID check

Available without hardware and when a scan fails. Staff select an approved guardian, review their available registered photo and the child's photo, compare the adult and their ID against the approved record, confirm the ID check and write a note of at least 12 characters. Do not record full ID numbers. Missing registration photos are stated explicitly, and staff must establish identity using the ID and approved record.

The request uses `method: manual`, `identity_confirmed: true`, `id_confirmed: true`, a guardian identifier and `reason`. An approved non-account pickup contact uses `pickup_guardian_id`; a registered parent uses `guardian_user_id`. Contacts without stored photos show a neutral placeholder. Both paths enforce the same live staff, tenant, guardian and attendance authorization.

## Registered images

Family registration already persists parent portraits in `users.photo_url` and child portraits in `children.photo_url`. Auth profile responses now include the user portrait. Communication contacts and detailed reports expose the relevant registered staff portrait through their existing authorized queries. Parent profiles, child reports and caregiver conversations no longer substitute bundled demo people. Broken mobile avatar images fall back to initials; pickup images explicitly report absence or failure.

## Verification

- 45 tests passed in the selected isolated-database backend suites, including photo prerequisites, photo revision rejection, unauthorized/revoked guardians, duplicate release and manual ID requirements.
- 33 frontend tests passed; TypeScript checking passed.
- Browser interaction checks passed for fingerprint/photo confirmation, save failure without a success animation, missing-photo manual fallback and manual checkout without a scanner. Run `frontend/scripts/pickup-ui.browser.cjs` with Playwright available (`PLAYWRIGHT_MODULE` can point to its installation). These use synthetic records and mocked scanner/API responses, not real fingerprint hardware.
- The legacy `portal.test.cjs` schema-based harness encountered a pre-existing shared-function migration conflict. It is not counted among the passing tests above; the current isolated-database suites provide the backend results.

The browser still reports a slot; photo comparison is a staff attestation. The change does not claim sensor authentication, liveness detection or independent server-side fingerprint matching. Test the actual R307S, registration photos, failed scans and manual fallback on the intended desk before the demonstration.
