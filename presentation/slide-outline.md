# Ankelba — final defense presentation

21 main slides + 3 appendix slides. Prepared from the local workspace on 16 December 2026.

Advisor name remains a clearly marked placeholder. Existing screenshots are local saved captures; no application data was changed.

## 01 — Ankelba: Connecting Parents and Daycare Centers

Opening: Ankelba connects the people responsible for a child’s day. Introduce the team, then explain that the presentation follows one fictional family from arrival to pickup. The advisor name was not found in the reviewed local materials and must be completed by the team. The title and team names come from the proposal. Existing screenshots are local project assets; their displayed data is illustrative UI content, not measured research or performance evidence.

Local evidence:
- Ankelba_Updated_Senior_Project_Proposal.docx
- README.md
- frontend/assets/ankelba-artwork.jpg
- frontend/assets/landing/app-home.png

## 02 — A day in a child’s life

Hana and Liya are fictional narrative characters, not research participants. Use the same names orally throughout. The illustration is an original project onboarding asset. Ask the audience to imagine the parent’s information needs without suggesting that the project measured anxiety or proved a social outcome. Transition: the questions are simple; the information often sits in different places.

Local evidence:
- frontend/src/theme/assets.ts
- frontend/assets/design/04-export-0.jpg
- Ankelba_Updated_Senior_Project_Proposal.docx: statement of the problem

## 03 — The communication gap

Frame these as the problem described in the local proposal, not as findings from a completed field study. No percentages, respondent counts or claims of measured improvement are asserted. The proposed platform addresses organization, continuity and permissions by linking records to a child and daycare. Transition: Ankelba gives the people involved a shared structure.

Local evidence:
- Ankelba_Updated_Senior_Project_Proposal.docx: §2
- Ankelba_SRS_AI_Readable.md: product perspective

## 04 — Introducing Ankelba

Reveal the product using the saved local home and report screens. Explain the core: authenticated accounts, structured child records, daily reports and communication. The screenshots remain original raster images; the slide’s headings and labels are editable. These stored captures were not newly captured during this presentation task. The implementation was checked against local source and the local system guide.

Local evidence:
- frontend/assets/landing/app-home.png
- frontend/assets/landing/app-report.png
- docs/project-guide/Ankelba_Complete_System_Guide.md: chapters 1, 8, 13 and 15

## 05 — What we aim to achieve

This is a concise restatement of the proposal’s general objective. Its full wording also includes centralized data management, AI-assisted guidance, guardian verification, product ordering and simple events. Specific objectives 1–3 concern study, requirements and database design; 4–7 cover secure access and the core daycare workflows; 8–11 add AI, biometric-assisted pickup, shop and calendar; 12 defines testing across functionality, usability, security, reliability and integrations. These are objectives, not a claim that every evaluation is complete.

Local evidence:
- Ankelba_Updated_Senior_Project_Proposal.docx: §3.1–3.2
- Ankelba_SRS_AI_Readable.md: §10, OBJ-01–OBJ-12

## 06 — Who uses Ankelba?

Super Admin is platform governance, not unrestricted permission to read private child data through daycare routes. Daycare administrators manage one center. Caregivers require a child assignment or an applicable front-desk duty for relevant actions. Parents require a link to the child. Front-desk duty is a time-bounded permission rather than a fifth user role. Parent accounts are provisioned through administration; do not imply unrestricted public parent signup.

Local evidence:
- docs/project-guide/Ankelba_Complete_System_Guide.md: chapter 2
- backend/src/app.js
- backend/src/middleware/auth.js
- backend/src/middleware/rbac.js

## 07 — What can Ankelba do?

Use these actual local screenshots to explain the most important implemented experiences. Reports structure meals, activities, mood, sleep and care notes. Messages connect permitted participants. Guardian management distinguishes approved pickup contacts from merely entered names. Other modules include events, health observations, shop and billing, but keep this slide focused on the family’s immediate care journey. Exact feature availability can depend on package and environment.

Local evidence:
- frontend/assets/landing/app-report.png
- frontend/assets/landing/app-messages.png
- frontend/assets/landing/app-guardians.png
- backend/src/modules/reports
- backend/src/modules/communication
- docs/project-guide/Ankelba_Complete_System_Guide.md: chapters 9, 13 and 15

## 08 — How information flows

Narrate the complete sequence with Liya. The administrator establishes the records and relationships before reporting is possible. The caregiver’s assignment and daycare limit what can be recorded. Hana’s guardian link governs which reports she may read. Pickup is a separate controlled state transition. The Super Admin supports the organization’s lifecycle rather than participating in each child’s daily reporting.

Local evidence:
- docs/project-guide/Ankelba_Complete_System_Guide.md: chapters 1, 2, 8, 10 and 13
- backend/src/modules/reports/reports.service.js

## 09 — Behind the system

The backend is a modular monolith: routes, validators, controllers and services share an Express process and PostgreSQL database. It is not a deployed microservice architecture. The diagram is a simplified logical view, omitting individual routers and worker details for readability. External services require configuration. Browser code handles staff and management portals; the native parent app has its own navigation. The current parent web route leads to the download experience. Fingerprint hardware is explained separately.

Local evidence:
- frontend/package.json
- backend/package.json
- backend/src/app.js
- backend/server.js
- docs/project-guide/Ankelba_Complete_System_Guide.md: chapter 3

## 10 — One platform. Separate daycare records.

Authentication loads the daycare from the verified account, not from a client-controlled role field. AsyncLocalStorage carries tenant context. The tenant pool sets transaction-local PostgreSQL settings; row-level security policies restrict rows. Separate migration, tenant and control privileges support these boundaries, and runtime checks reject unsafe roles. RLS separates centers, while application checks distinguish families inside one center. Record state and subscription checks may further restrict actions. This describes implemented safeguards, not a certification or a fresh penetration-test result.

Local evidence:
- backend/src/middleware/auth.js
- backend/src/db/tenant-pool.js
- backend/src/db/runtime-policy.js
- backend/src/db/migrations/021_runtime_rls.js
- docs/project-guide/Ankelba_Complete_System_Guide.md: chapter 4

## 11 — The child connects the records

This is a focused ERD, not the complete database. Users and children have a many-to-many relationship through guardian_links. A child has many attendance records and reports. Each report has meal and activity rows. The reporter caregiver_id references users. Daycare foreign keys and later tenant-integrity constraints reinforce ownership; not all composite constraints are drawn. Migration 063 changes report uniqueness from child/date to child/date/session, allowing midday and end_of_day records. The diagram must be read with later migrations rather than only migration 004.

Local evidence:
- backend/src/db/migrations/002_core_identity.js
- backend/src/db/migrations/003_attendance.js
- backend/src/db/migrations/004_reporting.js
- backend/src/db/migrations/013_multi_tenant_saas.js
- backend/src/db/migrations/063_daily_report_sessions_and_photos.js

## 12 — What happens when a caregiver saves?

Trace reports.routes.js to reports.service.js. The route permits caregiver/admin creation, validates the payload and calls the service. The service checks child ownership and caregiver assignment, starts a transaction, writes the header and detail rows, and commits or rolls back. A parent read is separately authorized by linkage. Midday/photos require the relevant migrations; compatibility fallback deliberately refuses unsupported writes. Do not imply that every report instantly reached a device: persisted data, push delivery and the parent reading it are different events.

Local evidence:
- backend/src/modules/reports/reports.routes.js
- backend/src/modules/reports/reports.service.js
- backend/src/modules/reports/reports.validator.js
- docs/project-guide/Ankelba_Complete_System_Guide.md: chapters 13 and 27

## 13 — Built as one connected application

Use the admin screenshot to tie the technical layers back to a user-facing workspace. Package manifests confirm the stack. The actual project uses Quicksand and Menbere fonts, with cream surfaces, navy text/buttons and category pastels. English and Amharic dictionaries support localization. Dashboard numbers in this existing screenshot are UI sample content, not performance results or project adoption statistics. The screenshot is not evidence of a fresh deployment.

Local evidence:
- screenshots/02_daycare_admin_dashboard.png
- frontend/package.json
- backend/package.json
- frontend/src/theme/tokens.ts
- docs/project-guide/Ankelba_Complete_System_Guide.md: chapters 3 and 30

## 14 — Pickup is an authorized state change

Be precise about the prototype. The R307S sensor and Arduino report a slot through Web Serial. The server checks the enrolled, approved adult and daycare context, then staff confirm the registered photo; a photo revision protects against some stale confirmations. Browser-reported slots are not authenticated proof of a fresh scan. Standalone biometric verification deliberately returns 503 until a trusted provider exists. Do not claim liveness detection, independent server fingerprint matching or measured biometric accuracy. Manual ID confirmation remains a controlled alternative. No real hardware test was run for this deck.

Local evidence:
- backend/src/modules/portal/portal.service.js
- backend/src/modules/portal/pickup-photo.js
- backend/src/modules/biometric/biometric.service.js
- frontend/src/portal/PickupVerification.web.tsx
- docs/project-guide/Ankelba_Complete_System_Guide.md: chapters 11–12
- screenshots/08_parent_guardian_pickup.png

## 15 — Testing: evidence with a clear boundary

The exact command executed was npm.cmd test in frontend, which runs node --experimental-strip-types --test scripts/*.test.cjs. It completed with 34 tests passed, zero failed, zero cancelled and zero skipped. The preserved output is presentation/frontend-test-results.txt. Tests include mocks and source-level harnesses; this is not a browser E2E pass or hardware validation. Backend test scripts are present for isolation, child safety, reports, communication and payments, but were not executed for this deck because this task does not modify application databases. Existing historical logs are separate evidence, not fresh results.

Local evidence:
- presentation/frontend-test-results.txt
- frontend/package.json
- frontend/scripts/*.test.cjs
- backend/package.json
- docs/project-guide/Ankelba_Complete_System_Guide.md: chapter 33

## 16 — Engineering challenges and responses

These are technical design challenges inferred from the implemented mechanisms, not an invented chronology of team incidents. Use concrete examples: tenancy blocks another center; version checks reject a stale form; idempotency returns the same logical order after retry; email/push delivery has independent status. Different workflows use different controls, so do not claim every endpoint implements identical idempotency or version semantics. Localization completeness tests do not replace language review with users.

Local evidence:
- docs/project-guide/Ankelba_Complete_System_Guide.md: chapters 4, 27, 30, 31 and 34
- backend/src/db/tenant-pool.js
- frontend/scripts/i18n-completeness.test.cjs

## 17 — What the project has achieved

The contribution is the integration of roles, workflows, records, interfaces and integrity rules within one application. These are implementation achievements supported by source, not measured effects on anxiety, efficiency, safety incidents or real daycare adoption. The team implemented the application logic; external AI generation, receipt services and sensor matching should be attributed to their providers/components. Transition: explain what is ready to show and where additional validation is needed.

Local evidence:
- docs/project-guide/Ankelba_Complete_System_Guide.md: chapters 1–34
- backend/src/app.js
- frontend/src/portal
- frontend/src/screens

## 18 — What still needs validation

AI, push, SMTP and receipt verification depend on configuration and service availability. Shop direct online payment initiation/webhooks return PAYMENTS_UNAVAILABLE; do not present live Chapa checkout as complete. Cash and receipt workflows are distinct. Fingerprint assistance currently relies on staff photo confirmation, with no trusted fresh-capture proof. The guide leaves user acceptance unverified, and no new study or load benchmark was conducted for this presentation. Next steps are recommendations, not implemented promises.

Local evidence:
- backend/src/modules/payments/payments.service.js
- docs/project-guide/Ankelba_Complete_System_Guide.md: chapters 11, 17, 19, 21, 27 and 33

## 19 — Live demonstration: follow Liya’s day

Preparation: use authorized demonstration accounts and safe sample records, not real families. Open relevant role sessions before presenting; confirm API availability and existing data. Narrate Hana and Liya even if the saved sample names differ. Show admin linkage, caregiver report and parent read in sequence. If write actions are needed, use a designated demo environment. This deck creation did not create records or change accounts. If the live app is unavailable, use these local screenshots and explicitly label the walkthrough as recorded UI evidence.

Local evidence:
- screenshots/03_caregiver_frontdesk_attendance.png
- docs/project-guide/Ankelba_Complete_System_Guide.md: chapter 36
- frontend/src/portal
- frontend/src/screens

## 20 — Can Hana answer her original questions?

Use the actual parent report to answer the opening questions. Scroll during a live demo to the report’s additional sections rather than pretending a single screenshot shows all details. A pickup flow must show approved authorization and the recorded attendance transition; do not assert a fresh fingerprint scan unless physical hardware was actually used. Close the demonstration by connecting the user experience to the database and permissions already explained.

Local evidence:
- frontend/assets/landing/app-report.png
- docs/project-guide/Ankelba_Complete_System_Guide.md: chapters 10, 11 and 13

## 21 — Connected care. Clearer communication.

Closing: Ankelba brings the daily care journey into a structured, role-aware application. Invite questions about architecture, database relationships, access control and verification. If asked for impact metrics or acceptance results, distinguish implemented functionality from evaluation that has not yet been conducted. The appendix provides implementation status, test traceability and local sources.

Local evidence:
- docs/project-guide/Ankelba_Complete_System_Guide.md
- presentation/frontend-test-results.txt

## 22 — Feature status at this local snapshot

Use this appendix when examiners ask whether a feature is complete. Source inspection proves implementation exists, not successful provider delivery or field acceptance. The local guide was written for a 12 December 2026 snapshot and was cross-checked here against key source files on 16 December. Existing screenshots are saved assets whose capture dates were not independently established.

Local evidence:
- docs/project-guide/Ankelba_Complete_System_Guide.md
- backend/src/modules/payments/payments.service.js
- backend/src/modules/biometric/biometric.service.js
- presentation/frontend-test-results.txt

## 23 — How requirements connect to verification

Full backend paths begin backend/scripts/. Exact names for abbreviated entries: phase4-attendance-frontdesk.test.cjs and phase5-reports-health-metrics.test.cjs. Full frontend paths for serial/UI entries are frontend/scripts/biometric-serial.test.cjs and frontend/scripts/fingerprint-presentation.test.cjs. The frontend run also includes image-upload, i18n-completeness and payment-session. This is a selection for discussion, not exhaustive requirement coverage.

Local evidence:
- frontend/package.json
- backend/package.json
- presentation/frontend-test-results.txt
- Ankelba_SRS_AI_Readable.md: §10–11

## 24 — Local sources behind this presentation

The presentation uses only local project content, not GitHub retrieval, stock screenshots or generated UI. Notes on each slide name its evidence. The scenario is explicitly fictional. Screenshot counts and dashboard numbers are illustrative interface data, not research statistics. The accompanying outline and source file make the deck reviewable. Native PowerPoint text, shapes, connectors and notes are editable; screenshots and original artwork remain images.

Local evidence:
- presentation/slide-outline.md
- presentation/build_deck.py
- presentation/asset-manifest.json
