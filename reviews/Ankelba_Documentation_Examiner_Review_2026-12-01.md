# Ankelba documentation: examiner-style review

**Reviewed:** 1 December 2026  
**Document:** `Ankelba_Final_Documentation_FINAL_v3h_TOC.docx`  
**Compared with:** the current working files in `C:/Users/Mistire/Desktop/final year project`, including uncommitted changes; Git HEAD observed as `0a578c8`.  
**Overall assessment: 62/100 — substantial work, but major corrections needed before submission.**

This is a provisional assessment of the documentation, not an official university grade or a prediction that the team will fail. The institution's marking rubric was not supplied. The strongest parts are the detailed architecture, business rules, transactional design and effort to document limitations. The greatest weakness is that the document presents an older implementation and incomplete verification evidence as a coherent final account of the current project.

The most consequential defense risks are unsupported user-trial conclusions, test results that cannot be traced to the claimed behavior, inaccurate pickup-security explanations, and errors in database theory. These are more important than adding pages or polishing the cover.

## 1. Score and review boundaries

| Area | Score | Reason |
|---|---:|---|
| Structure and coverage | 14/15 | Broad chapter coverage, requirements, models, implementation, testing, manuals and references. |
| Problem evidence and requirements | 9/15 | Clear domain problem, but limited documented field evidence; acceptance criteria often describe implementation mechanisms. |
| Architecture, database design and explanation | 13/20 | Strong engineering content; normalization and RLS explanations contain errors, and several models need correction. |
| Agreement with the current project | 10/20 | Multiple core rules, limitations, excerpts and recommendations describe an older build. |
| Testing and evaluation evidence | 9/20 | Detailed test inventory and acknowledged gaps, but raw historical logs are unavailable here and several Pass mappings are insufficient. |
| Presentation and reproducibility | 7/10 | Useful appendices, weakened by placeholders, broken cross-references, stale inventories and incomplete API listing. |
| **Total** | **62/100** | **A strong foundation requiring evidence and consistency repair.** |

I extracted the document text and tables, inspected selected embedded diagrams, compared major claims with source files, migrations and test definitions, and ran the current frontend unit tests. **All 33 frontend tests passed across six test files** using Node v22.11.0. The saved result is [current-frontend-tests.log](</C:/Users/Mistire/Desktop/final year project/tmp/document-review/current-frontend-tests.log>).

I did not rerun the complete PostgreSQL-backed backend suite, test a physical fingerprint sensor, verify live payments or email delivery, conduct a user trial, or validate production deployment. I did not render every Word page, so page layout, TOC pagination and print legibility still need a final Word/PDF review. References below use document section and table names rather than potentially stale page numbers. The original DOCX and application source were not edited for this review.

## 2. Highest-priority findings

### A. The daycare trial has no usable evidence in its own appendix

**Location:** Appendix F, especially F.2 and Table F.1; methodology and trial conclusions elsewhere.

The document says the team took the system to a daycare. Its trial table still contains `[DATE OF THE TRIAL]`, `[NUMBER AND ROLES OF THE PEOPLE WHO TRIED THE SYSTEM]`, `[THEIR FEEDBACK]`, and other literal placeholders. The closing paragraph nevertheless concludes that the main flows can be used by real daycare staff.

**Why an examiner will care:** this is a claim of evaluation without the supporting record. It also weakens the evidence that the requirements reflect actual daycare needs. General descriptions of paper records and communication problems do not establish how frequently those problems occurred at the studied center.

**Likely question:** “Who tested it, when, which tasks did they complete, and what changed because of their feedback?”

**Correction:** record only genuine information: date, anonymized center identifier if needed, participant counts and roles, recruitment method, tasks, observations, completion/failure results, feedback and resulting changes. Distinguish staff from parent participants. Preserve consent appropriately and avoid publishing children's identifying information. If the trial was not conducted or cannot be substantiated, remove the success conclusion and mark it as planned or undocumented. Do not invent participants, quotations or measurements.

### B. Several Pass labels do not establish the requirement they are attached to

**Location:** Tables 4.8 and 4.12; Sections 4.2.5–4.2.7 and the conclusion.

Examples that are directly visible in the document:

| Claimed verification | Evidence cited | Problem |
|---|---|---|
| TC-06: signing out invalidates issued tokens | A password-change test | Password change is a different trigger. The current endpoint authorization test contains logout/reuse assertions, so map the requirement to those exact assertions and verify the two-client scenario separately. |
| FR-10, FR-11 and FR-13 | TC-61 audit isolation | Audit isolation does not establish platform health monitoring and platform user listing. |
| FR-15: staff creation | A test that prevents administrators editing/deactivating admin accounts | A permission-denial test does not establish successful staff creation. |
| FR-14: soft deletion | Restrictive foreign-key cases | Restrictive foreign keys do not by themselves prove the soft-delete workflow. |
| FR-24: pickup-contact approval | TC-35, explicitly the negative side | Rejecting an unauthorized pickup does not prove that approval and subsequent use work correctly. |

**Why an examiner will care:** a long table with Pass in every applicable row is weak evidence if the assertions verify a neighboring behavior. This can undermine confidence in the whole evaluation chapter.

**Correction:** give each requirement an exact test file, test name, relevant assertion, run identifier and artifact. Use statuses such as **verified by execution**, **partially verified**, **inspected only**, **failed**, and **not executed**. Separate automated API evidence from manual UI observations, physical hardware tests, external-provider tests and user acceptance. Do not describe an automated assertion as a recorded manual execution.

### C. Historical test totals cannot currently be reproduced from the supplied evidence

**Location:** Table 4.6, testing summary, defect table and conclusion.

The document reports 344 tests, 341 passes and three failed test results, excluding an isolated rerun. Its arithmetic is internally consistent; the problem is not the sum. It points to raw logs under `docs/final-documentation/test-results/`, but the current workspace has no `docs` directory. I therefore cannot independently verify that historical run from the materials supplied.

A test being classified as a cleanup or fixture problem can be reasonable, but it does not prove that the application has zero correctness defects. State that no application defect was identified by those particular failures, rather than generalizing to the whole system.

**Correction:** archive a complete run against the exact submission build: commit/snapshot, dependency lockfiles, runtime versions, database version, commands, exit codes, raw output and defect disposition. Keep historical results dated; add a separate current run rather than silently replacing the old numbers. Resolve or clearly retain failures before claiming a clean run.

### D. Pickup verification is described using code that is no longer current

**Location:** Section 3.1.5.6, Sections 4.1.3.6 and 4.1.4, Table 5.1, Recommendation 1, and Appendix E.3.

The document repeatedly describes `match_score`, a default of 0.95 and a threshold of 0.85. The current pickup service instead validates a slot in the range 1–300 and checks active references and unique ownership for an authorized guardian. Its audit metadata explicitly labels the evidence `browser_reported_scanner`. The separate biometric verification service returns HTTP 503 until a trusted scanner provider is available.

See [portal.service.js](</C:/Users/Mistire/Desktop/final year project/backend/src/modules/portal/portal.service.js:104>), [biometric.service.js](</C:/Users/Mistire/Desktop/final year project/backend/src/modules/biometric/biometric.service.js:240>) and the [hardware README](</C:/Users/Mistire/Desktop/final year project/hardware/arduino-fingerprint/README.md>).

**The remaining security limitation is real:** linking a reported slot to an authorized guardian is not proof that the adult at the desk just supplied that fingerprint. The document's suggestion that authorization prevents release to an arbitrary person is incomplete: a request can claim the identity of an authorized person. An audit record records the claim; it does not authenticate the physical adult.

**Likely question:** “What prevents someone supplying an authorized guardian's slot without scanning?”

**Correction:** describe the actual trust boundary and retain an independently checked manual identity procedure. Future work should require trusted device identity, secure provisioning and fresh, authenticated, replay-resistant evidence. Merely moving a numeric comparison to the server does not establish that evidence. Do not claim that a database-backed test with synthetic slot inputs proves physical sensor accuracy or the security of USB/browser transport.

For physical validation, record the exact board/sensor, successful and failed scans, revoked and wrong-child guardians, disconnection, timeout, restart, slot conflict and manual fallback. Do not release a real child based solely on this prototype.

### E. The principal daily-report business rule contradicts the current database

**Location:** FR-46, BR-08, UC-12, daily-report sequences, Section 4.1.3.7, TC-40 and Appendix E.6.

The document specifies one report per child per day. Current migration 063 and report validation support `midday` and `end_of_day`, with uniqueness on **child + date + session**. Two reports for the same child on the same date are therefore permitted when their sessions differ.

Evidence: [migration 063](</C:/Users/Mistire/Desktop/final year project/backend/src/db/migrations/063_daily_report_sessions_and_photos.js>) and [report validation](</C:/Users/Mistire/Desktop/final year project/backend/src/modules/reports/reports.validator.js:12>).

**Likely question:** “Your requirement says one per day; why does your demonstration allow two?”

**Correction:** decide and document the intended approved rule, then align requirements, schema, UI, diagrams and tests. For the current implementation, document one report per child per date per session, and test rejection of a duplicate session while allowing the other session. Include the report/meal photo capability now present in the implementation.

### F. The database theory explanation needs correction

**Location:** Section 3.1.6.5, Normalization.

Three statements are especially vulnerable:

1. **A surrogate primary key does not establish normalization by itself.** Dependencies must be analyzed against candidate keys and domain facts. The explanation dismisses composite unique keys merely because they were not chosen as primary keys. Show actual keys and functional dependencies for a few central relations instead of claiming the whole schema is normalized from its use of IDs. Normal forms depend on these relationships, as explained in [Aalto University's database material](https://fitech101.aalto.fi/en/courses/databases/part-8/4-normalization).
2. **An order's charged unit price is not automatically a 3NF violation.** The current catalog price and historical transaction price represent different facts. Across orders, the same product may have different charged prices. The alleged dependency from product to historical charged price therefore cannot simply be assumed. Keep the historical price; correct its theoretical explanation.
3. **PostgreSQL RLS policies are allowed to consult other rows/tables.** The document says they must decide only from the row or otherwise every read requires recursive policy evaluation. PostgreSQL explicitly supports subqueries and functions in policies. Keeping `daycare_id` on the row can simplify policy design and improve performance, and supports composite ownership constraints; it is a design choice, not that claimed database restriction. [PostgreSQL 17 row-security documentation](https://www.postgresql.org/docs/17/ddl-rowsecurity.html).

**Likely questions:** “What are the candidate keys? Show one functional dependency. Why is the historical price a violation? Can an RLS policy contain a subquery?”

### G. The claim that every migration is reversible is false for the current project

**Location:** NFR-17, TC-62, setup appendix and related reliability discussion.

[Migration 058](</C:/Users/Mistire/Desktop/final year project/backend/src/db/migrations/058_push_activity.js:106>) deliberately throws in its `down` function and requires forward retirement. Migration 063 attempts to restore the old one-report-per-day constraint during rollback; that cannot succeed if existing data contains both daily sessions for one child/date without first resolving those rows.

**Correction:** identify exactly which migration range a rollback test exercises. Document irreversible changes and forward-fix/restore procedures. Do not claim that the entire current schema can be rolled back and reapplied without data loss merely because a subset of migrations has such a test.

### H. A current security issue is absent from the document

The new email authentication flow logs the generated verification/reset code with its recipient and request ID through an unconditional `console.log` in [auth-codes.js](</C:/Users/Mistire/Desktop/final year project/backend/src/modules/email/auth-codes.js:54>).

**Why this matters:** someone with access to those logs could obtain a still-valid code. This is a confirmed source-level exposure, not a claim that account compromise has occurred. Its practical reach depends on whether that code path runs and who can access application logs.

**Correction:** remove secret code logging from the running application, use non-secret correlation metadata, and verify the logging behavior. Record this as an actual defect and its resolution, rather than allowing outdated limitations to occupy the whole security discussion. No source changes were made during this review.

## 3. Other verified document–project mismatches

| Document location/claim | Current source evidence | Required update |
|---|---|---|
| Table 5.1 and Recommendation 2: password minima of 4, 6 and 12 | Shared `backend/src/config/password-policy.js` requires at least 8 characters and at most 72 UTF-8 bytes; SaaS admin creation uses it, and checkout uses 8/72 bounds. | Replace the old comparison with current enforcement and its test evidence. Do not imply existing accounts were retroactively changed. |
| Sections 1.4.2, 4.2 and Table 5.1: no frontend tests | Six frontend test files exist; this review ran 33 tests, all passing. | Include the actual coverage. These are not proof of full screen, accessibility or end-to-end coverage. |
| Table 5.1, CC-10, TC-64 and Recommendation 4: payment sessions cannot be cancelled | `subscription-payments.routes.js:21` exposes POST `/payment-intents/:id/cancel`; migration 069 and frontend cancellation logic exist. | Document eligibility and denial behavior. Cancellation of an unpaid pending session is different from reversing a verified payment. |
| Recommendation 5: parents are not notified on pickup | Migration 058 maps attendance checkout to a `pickup` push event and creates an attendance insert trigger. | Document queueing and delivery separately. A queued event does not prove a phone received or displayed it. |
| Table 5.1 and Recommendation 11: English-only safety substrings; Amharic as future work | The active AI guide imports a bilingual deterministic `safety-classifier.js`, with English and Ethiopic patterns. | Explain the actual rule-based classifier and bilingual evaluation. Do not describe it as a trained or clinically validated model. |
| Section 3.1.5.1 and Table 5.1: active AI UI fabricates a child and answer when the server fails | The stale fallback exists in `services/aiService.ts`, but the source search found no call sites. The active `AIGuideScreen.tsx` calls `/ai/guide` directly and shows an error on request failure. | Distinguish unused code from current user-visible behavior. Remove obsolete code separately if desired. |
| NFR-30 and Section 3.1.5.5: recovery does not depend on outbound email | The active ForgotPassword screen calls `/email/request-code`; the mounted email service rejects requests when delivery is unavailable. | Describe the current email-code/outbox/worker flow, failure states and delivery requirement; distinguish it from the legacy recovery implementation. |
| Table 5.1: no production deployment configuration | Root `Dockerfile`, `ETHIODEPLOY.md`, production startup and backup-related scripts exist. | Acknowledge configuration while separately stating whether deployment, TLS, monitoring and restore have actually been verified. |
| Setup/architecture: 62 migrations, 31 modules | At inspection there were 71 migration files, through 070, and 32 module directories. | Regenerate all counts against a frozen submission snapshot. File counts are not a measurement of the applied live database. |
| Appendix C: “Complete API Endpoint List”; generated summary “cannot drift” | It contains route-file counts, not a full method/path contract; new endpoints are absent from the old snapshot. | Add actual methods, mounted paths, auth/role rules and request/response examples. A generated static snapshot can become stale. |
| Appendix E and object-design text reference Section 4.3.x and 3.5.6 | The relevant implementation sections are under 4.1.3.x; the cited numbering does not match the present structure. | Repair cross-references and regenerate Word fields/TOC after final edits. |

Do not update only Table 5.1. Search the entire document for each obsolete claim: several recur in requirements, code excerpts, algorithms, diagrams, test cases and conclusions. The introduction says excerpts are verbatim; regenerate them from the final source rather than retaining old code under that description.

## 4. Claims that need narrower wording or stronger evaluation

### Route authorization and tenant isolation

The endpoint sweep is useful, but its description is broader than the test. `backend/scripts/endpoint-authorization.test.cjs` explicitly selects legacy authentication, enumerates direct mounted route layers, and checks forbidden roles when it discovers route-level role metadata. It does not automatically establish every nested route, every in-service authorization branch, every same-tenant ownership check, or every successful workflow. It also needs an updated public-route inventory for newly added email endpoints.

Document exactly what it enumerates and what it asserts. Preserve separate tests for cross-tenant access, a parent accessing another family's child within the same tenant, staff assignment, suspension and session revocation. Tests of a disabled authentication scheme must not be presented as evidence that the active scheme has those same protections.

The RLS work is a genuine strength. Explain its boundary: restricted tenant runtime queries, governed control-pool access, application-level object authorization, and ownership foreign keys are different controls. Avoid saying that isolation is independent of all application correctness. PostgreSQL also treats superusers, BYPASSRLS roles and ordinary table owners differently; FORCE RLS does not erase every exception. [PostgreSQL's role-security rules](https://www.postgresql.org/docs/17/ddl-rowsecurity.html).

The document correctly acknowledges browser token storage in `localStorage`; that is still present in the current code. An HttpOnly cookie does not protect the separate script-readable copy. Retain this limitation accurately.

### Performance, availability and feasibility

Indexes and connection pooling are mechanisms, not measured response-time or capacity requirements. Choose representative workflows, expected data volumes, concurrency and a constrained-network profile. Establish acceptance targets before the final acceptance run, then report latency percentiles, error rate and resource use. A preliminary baseline can inform targets; setting targets after seeing the acceptance result makes the conclusion weaker.

Keep three failures separate: an external provider is unavailable, the application server is unavailable, and the user's internet connection is unavailable. Independence from an AI/payment provider does not establish offline client operation. Describe the real operational fallback and later reconciliation procedure.

Economic feasibility is currently qualitative. Add a cost model with stated assumptions for hardware, hosting/database, email, verification requests, AI usage, maintenance and backup. Show initial versus recurring costs and modest versus heavier usage. Obtain actual prices when preparing it; do not invent cost figures or claim profitability without assumptions.

### Models and diagrams

Figure 2.5's login sequence presents 429, 422 and 401 responses followed by the successful login flow in one numbered sequence without explicit alternative/termination branches. That makes a rejection look like a step before successful authentication. Use guarded alternatives or separate success/failure diagrams, and inspect the other sequences for the same issue.

Figures 2.1–2.2 read more like role-to-feature maps than clear UML use-case diagrams. Make actors, use cases, system scope and relationship meanings explicit. Standard classifier rectangles can be used in UML, so rectangles alone are not the criticism; the present shapes and the `precedes` relation need a clear, valid notation or should be labelled as an informal map. Avoid crossing lines through labels and verify diagram legibility at printed size.

Do not claim a use-case count error merely because UC-21 and UC-22 appear: the document explicitly explains that these are supporting use cases without their own tables.

### References and research contribution

The bibliography is substantial, but software documentation supports descriptions of tools; it does not establish local daycare practice or user acceptance. Give exact source titles, relevant pages/tables and retrievable links for background claims, particularly where a citation points only to an organization's home page. I have not authenticated every reference or the institution's cited internal guideline.

State the team's original contribution precisely: workflow design, authorization, tenant isolation, integration, transactional handling, interface and evaluation. Attribute fingerprint matching to the sensor/library and AI text generation to external providers. Explain why commerce, subscriptions and AI belong in the project's scope and which measurable objectives they serve.

## 5. Where examiners are most likely to concentrate

These priorities are an assessment based on this project's claims, not knowledge of a particular panel.

| Priority | Focus and document location | Question to rehearse | Strongest evidence to prepare |
|---|---|---|---|
| 1 | Problem, objectives and Appendix F | “Who needs this, how did you establish that, and did it improve their work?” | Genuine field notes, participant/task record, objective-to-result table and limitations. |
| 2 | Pickup and attendance; UC-07/09/11, Sections 4.1.3.4–6 | “Can an unauthorized adult collect a child? What does the scanner really prove?” | Adult-only controlled demo, authorization failures, revoked contact, no-match/disconnect, manual identity process and audit trail. |
| 3 | Multi-tenancy and roles; Sections 3.1.6–7 | “What happens if I change the daycare ID or request another child's record?” | Two synthetic daycares and two families in one daycare; API denial and restricted-role SQL tests; explain tenant versus object authorization. |
| 4 | Database design and transactions | “Explain your keys, normalization and concurrent updates.” | Correct functional dependencies, current ERD, duplicate report session rejection, double-checkout/stock contention and rollback evidence. |
| 5 | Test validity; Section 4.2 | “Show the test that proves this requirement.” | Exact assertion and raw result at the submitted snapshot; clear distinctions between test levels and unresolved failures. |
| 6 | Payments and subscriptions | “Can the same receipt activate two accounts? What happens during a provider failure?” | Isolated/sandbox replay, wrong amount/recipient, duplicate reference, timeout, review queue and unpaid-session cancellation cases. |
| 7 | AI safety and privacy; Section 3.1.5.1 | “What leaves the system, what did you build, and does it work in Amharic?” | Sanitized outbound payload, consent behavior, ownership check, English/Amharic safety examples and provider-outage fallback. |
| 8 | Authentication and recovery | “How do you revoke a session? Who can read the token or reset code?” | Active auth-mode explanation, logout/reuse, suspension, reset expiry/reuse tests, removal of code logging and accurate storage limitations. |
| 9 | Practical usability | “Can a caregiver use this during a busy arrival/pickup period?” | Observed task results, readable validation, narrow-screen checks and English/Amharic UI review. |
| 10 | Deployment and originality | “Can another person install it, restore it and maintain it? Which work is yours?” | Clean setup rehearsal, environment checklist without secrets, restore exercise and a contribution/dependency map. |

For each core feature, every team member should be able to follow one example from **requirement → UI action → endpoint → service check → database constraint/transaction → test result**. That explanation is stronger than memorizing file names or test totals.

## 6. Recommended repair order

1. **Freeze the submission baseline.** Record the exact source snapshot, dependencies, migration state and documentation date so further development does not silently change the evidence.
2. **Repair unsupported evidence first.** Complete the genuine trial record or withdraw the claim; restore test logs; correct unjustified Pass mappings; classify open failures honestly.
3. **Fix the high-risk technical account.** Update pickup trust, reporting sessions, recovery flow and migration reversibility. Correct normalization/RLS explanations. Address secret code logging in the application and record the fix.
4. **Synchronize the entire document.** Update limitations and recommendations, requirements, diagrams, excerpts, inventories, API appendix, screenshots and manuals together.
5. **Close the demonstration gaps.** Run relevant backend and frontend checks on the frozen build; record controlled UI, physical-hardware and provider cases separately. Execute genuine UAT and a small, defined performance evaluation if time permits.
6. **Rehearse the adversarial questions above.** Use synthetic demonstration data, include failure paths, and have an honest fallback for unavailable external services or hardware.
7. **Finish presentation last.** Repair references/cross-links, regenerate TOC and lists, and inspect exported PDF pages for clipped tables, unreadable diagrams and broken pagination.

## 7. Suggested replacement wording for the most problematic claims

These are drafts to adapt only after confirming the final implementation and evidence.

**Daily reports:** “A child may have one report for each supported session on a given date. The supported sessions are midday and end_of_day. A database uniqueness constraint on child_id, report_date and session rejects a duplicate session.”

**Fingerprint boundary:** “The prototype sensor performs matching locally and the browser reports a slot. The server checks the slot's unique association with an active guardian authorized for the selected child, together with the staff member's permissions. This does not prove a fresh scan or authenticate the physical sensor. The prototype therefore requires an independently checked manual identity process until trusted device evidence is implemented and evaluated.”

**Testing:** “Results apply to the recorded source snapshot and test environment. A requirement is marked verified only where an executed assertion directly checks the claimed behavior. UI observations, hardware trials, external-provider tests and user acceptance are reported separately. Passing these tests does not establish the absence of all defects.”

**RLS design:** “Tenant identifiers are carried on protected rows to simplify tenant policies and support composite ownership constraints. Tenant queries use restricted runtime roles; governance queries use a separate controlled path. Application checks remain necessary for permissions within a daycare.”

**Trial, if evidence is unavailable:** “A structured user acceptance evaluation has not been evidenced in this report. The suitability of the workflows for daycare staff remains to be established through recorded tasks and participant feedback.”

The document does not need more unsupported certainty. It needs a consistent description of the submitted build, correct technical explanations, and evidence that the team can show and defend.
