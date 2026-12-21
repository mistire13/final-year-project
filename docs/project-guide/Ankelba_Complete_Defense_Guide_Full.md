# Ankelba — Complete System and Logic Guide

## About this book

This book explains the Ankelba project in plain English, from the buttons a parent or caregiver uses to the services, database rules and background workers that support those buttons. It is intended for the project team, an examiner, a future maintainer and a reader who understands the daycare problem but is not yet comfortable reading the source code.

The source snapshot was inspected on 12 December 2026. The guide describes the files in the project workspace, including working files that may differ from an earlier report. It is an implementation study guide, not a claim that every feature has passed a live demonstration or that the application has been certified for production use. A source implementation, a passing automated test, a successful hardware test and acceptance by real daycare users are four different forms of evidence.

The main chapters explain the feature families and their important decisions, state changes, checks and failure paths. The appendices inventory the source files, route declarations, migration history, schema declarations, named functions and test declarations so that smaller features remain discoverable. Generated inventories are navigational references; they are not a substitute for the explanations or proof of complete runtime coverage. Third-party package internals, generated builds, secrets, customer records and dependency source code are deliberately outside this project guide.

Read chapters 1–6 first for the overall model. Read the feature chapters for the workflows you will demonstrate. Use the technical chapters to explain why the design behaves as it does. Use the appendices to find the exact implementation. A source reference is relative to the project root. Configuration variable names are shown where useful, but no configured passwords, access tokens or API keys are included.

## Evidence labels used throughout

- Implemented: the current source contains the behavior. This does not assert that a live provider or device was exercised.
- Conditional: the behavior depends on an environment setting, an active subscription, an external service or suitable hardware.
- Preview or legacy: code exists, but it is a separate, older or restricted path. Its existence must not be described as the active production workflow without checking how it is mounted.
- Unavailable: the current service deliberately refuses the operation.
- Not verified here: this documentation task did not execute the relevant end-to-end scenario.

## Snapshot checks

The preceding readiness assessment in this chat executed the frontend test command and observed 34 passing tests with zero failures. The TypeScript check completed successfully. Saved verification logs in the repository record earlier backend and browser checks, but they are historical evidence. This guide does not turn those logs into a fresh full-suite result. No new daycare user study, real fingerprint enrollment, live payment, live email delivery or production deployment was performed to prepare this book.

# 0. Start here: technical ideas with daycare examples

## 0.1 Software, system and feature

Software is a set of instructions that a computer follows. A system is the connected arrangement of software, stored information, devices and people that performs a job. A feature is one useful ability within that system, such as recording arrival or sending a message. Logic means the rules and sequence of decisions that make a feature behave correctly. For example: if a child is not checked in, reject checkout; otherwise check the collecting adult and staff permission before saving.

Think of Ankelba as a daycare office with several desks. The reception desk accepts requests, the records clerk checks and stores information, the filing room keeps records, and a messenger delivers notices. In software these roles resemble the frontend, backend, database and notification workers. They cooperate, but they do different jobs.

## 0.2 Frontend and backend

The frontend is the part the user sees and touches: screens, forms, buttons, menus and messages. A parent's daily report screen is frontend work. The backend is the program running on the server that receives requests, checks permissions, applies rules and reads or changes stored records. It is like the office clerk who checks whether a person is entitled to a file before handing it over.

Hiding a button in the frontend is not a sufficient security rule. A person can send a request without using that button. The backend therefore checks permissions again. If a parent asks for another family's report, the server should reject the request even if the person knows the report's number.

## 0.3 Server, client, request and response

A client is a program asking for a service, such as the parent app. A server is a program providing that service. A request is the message sent by the client: for example, “Give me child 12's reports.” A response is the server's reply: the permitted reports or an error. The internet or a local network carries those messages.

A server does not have to be a large physical machine. It can be a process on your laptop during development or on a hosting platform after deployment. Running the frontend alone does not create the database or automatically start the backend.

## 0.4 API, endpoint, HTTP and JSON

An API is an agreed way for programs to communicate. An endpoint is one address in that API, such as /api/reports. HTTP is the request/response protocol used here. GET usually reads information; POST usually creates a record or starts an action; PATCH changes selected information; PUT commonly replaces a defined representation; DELETE requests removal or revocation according to the endpoint's contract.

JSON is a structured text format used to send values. A report request can contain child_id, session and a list of meals. JSON is not a database and is not automatically trusted. The backend must check the values. A field saying role: admin does not make a parent an administrator.

## 0.5 Database, table, row and key

A database is an organized store of information. A table is a collection of one kind of record, similar to a carefully structured spreadsheet. A row is one record, such as one child. A column is one kind of value, such as the child's name or date of birth. A primary key identifies a row. A foreign key connects that row to another table, such as a report's child_id referring to a child.

A query asks the database to read or change information. SQL is the language used for those queries. PostgreSQL is the database software. An index helps the database find relevant rows efficiently, rather like a book index. An index is not a substitute for access control or proof that a screen is fast under heavy load.

## 0.6 Multi-tenant SaaS, explained slowly

SaaS means Software as a Service. Instead of each daycare owning a completely separate copy of the application and maintaining it alone, the platform provides the software as an ongoing service. A tenant is one organization using that service. Multi-tenant means several organizations use the same platform while keeping their information separated.

Imagine one apartment building. The building is Ankelba, each apartment is a daycare and the people inside are that daycare's users. Sharing the building does not mean one apartment's key should open another apartment. In Ankelba, daycare_id is part of identifying which organization a record belongs to. Verified account context and database policies help keep the apartment doors separate.

For example, Center A and Center B both use attendance. They do not need two completely unrelated attendance programs. They use the same program, but a Center A request is restricted to Center A records. Inside Center A, a parent still needs permission for their own child. Multi-tenancy separates organizations; parent-child authorization separates families within an organization.

## 0.7 Authentication, authorization and RBAC

Authentication asks, “Who are you?” Login with valid credentials answers that question. Authorization asks, “What are you allowed to do?” RBAC means Role-Based Access Control: a person's role grants a category of permissions. An administrator may create events; a parent may read them. Ownership and assignment checks then narrow access to the correct records.

A session is the continuing authenticated relationship after login. A token is a credential the app presents on later requests. JWT is the signed token format used by the active authentication path. Signed means the server can detect tampering; it does not mean the token's contents are secret or that a stolen token is harmless.

## 0.8 Validation, business rule and constraint

Validation checks whether input has the required shape and allowed values. A date of birth must be a valid date; a quantity must be positive. A business rule checks whether the operation makes sense in the daycare workflow. A child must be checked in before checkout. A database constraint enforces a condition when records are saved, such as uniqueness of a report session.

These checks overlap on purpose. The frontend helps the user correct a form. The backend protects the operation even when the frontend is bypassed. Database constraints protect stored consistency even when two requests arrive together.

## 0.9 Transaction, race condition and idempotency

A transaction is an all-or-nothing group of database operations. If family enrollment creates the child but fails to link the parent, the transaction can undo the partial change. A race condition occurs when simultaneous operations interfere: two workers both believe a child is still checked in and attempt checkout. Locks and constraints help ensure one valid transition wins.

Idempotency means that retrying the same logical request does not create a second effect. Imagine a parent taps Place order, the network briefly drops and they tap again. An idempotency key identifies the original action so the server can return the existing order. It must also reject using the same key for different order details.

## 0.10 Synchronous work and background work

Synchronous request work is performed while the server prepares the immediate response. Background work happens separately, often on a repeating timer. An email may first be saved in an outbox table; a worker sends it afterward. This lets the record save survive a temporary email outage and gives delivery its own retry process.

A queue is a list of pending work. A worker processes that work. A retry is another attempt after failure. A lease temporarily reserves a job so two workers do not perform it at the same time. A notification can therefore be queued, being attempted, sent to a provider or failed; these states are not all equivalent to “the parent read it.”

## 0.11 Integration, hardware and AI

An integration connects Ankelba to another system. SMTP connects to email delivery. A receipt-verification service supplies evidence about a bank transaction. An AI provider generates text from a prompt. Hardware means a physical device, such as the fingerprint sensor and Arduino board.

OCR means Optical Character Recognition: extracting text from an image. It is like reading the numbers printed on a receipt. Reading a receipt does not prove that it is genuine. Likewise, AI text generation is not the same as a verified medical answer, and a browser-reported fingerprint slot is not the same as authenticated capture evidence.

## 0.12 How to explain a feature in your defense

Use this five-part pattern: “The user does X. The frontend sends Y. The backend checks Z. The database saves these records. If a check fails, the system does this instead.” You can use that pattern for a report, a payment, a new guardian or an event. It shows understanding without requiring you to recite source code.

When a technical term is confusing, return to the real operation. Tenant isolation means the wrong daycare cannot read the child. A transaction means checkout and its evidence stay together. Idempotency means retrying does not create another order. A version conflict means someone changed the record while your form was open.

# 1. The project and the problem it solves

## 1.1 What Ankelba is

Ankelba is a shared platform through which daycare centers manage child information and communicate with parents. A daycare records attendance, daily meals and activities, care instructions, health observations and pickup decisions. A parent sees the information permitted for their linked children. The same system also provides events, messaging, payments, daycare product ordering and an AI guide for everyday parenting questions.

The system has a second layer: management of the platform itself. A platform operator reviews daycare applications, manages subscription packages, monitors service information and handles platform support. This is separate from administering the private records inside a daycare. The project is therefore both a daycare application and a multi-tenant software service.

The practical problem is fragmented information. Paper attendance, separate messages, verbal instructions and informal payment records make it difficult to establish what happened, who recorded it and who is allowed to see it. Ankelba connects these records through authenticated accounts and structured relationships. It does not prove that every information problem has disappeared; that outcome would need evaluation with real users.

## 1.2 A complete day in the system

An administrator registers a child and links a parent. The parent completes the permitted care profile and emergency contacts. A caregiver assigned to that child or an authorized front-desk worker records arrival. During the day, the caregiver records meals, play, sleep and observations. Health or incident information can be recorded separately because its urgency and visibility are different from a routine activity report.

The parent opens the app and selects a child. The home screen, reports, attendance history and messages use that account and child context. A report notification can bring the parent back to the saved report. At pickup, staff establish which approved adult is collecting the child, perform the required identity confirmation and save checkout. The system records the attendance transition and related verification evidence. Separately, the daycare may issue an invoice, receive a payment record or fulfill an order.

## 1.3 What the project does not automatically establish

A stored health observation is not a medical diagnosis. A scanner slot is not authenticated proof of a fresh fingerprint scan. A receipt image is not, by itself, proof of payment. A message saved in the database is not proof that a phone displayed a notification. A subscription payment record is not an instruction to transfer money. A software setting called a reminder does not necessarily create a scheduled device alarm.

These distinctions matter in a defense. They make the explanation more accurate and help identify what the team built: workflow design, access control, transactional record handling, user interfaces and integrations. External AI generation, optical character recognition libraries and fingerprint matching inside the sensor should be attributed to their respective providers or components.

## 1.4 Project boundaries and terminology

A tenant means one daycare organization. A workspace means the account context currently selected by the user. A guardian link connects an application user to a child. A pickup guardian request describes an additional collecting adult and has an approval lifecycle. A subscription pays for access to Ankelba; a care invoice pays the daycare for a child's care; a shop order buys a product. These are different records and must not be merged in an explanation.

Sources: README.md; Ankelba_Updated_Senior_Project_Proposal.docx; backend/src/app.js; backend/src/modules/saas; backend/src/modules/children.

# 2. Roles, workspaces and permissions

## 2.1 Platform operator

The super administrator manages the platform: applications, daycare activation and suspension, package settings, platform revenue, payment review, support messages, platform audit information and system health. The operator is not automatically a daycare caregiver. The application places a shared guard in front of private daycare APIs that requires an admin, caregiver or parent account belonging to a daycare, and rejects impersonation.

This means an examiner should not be told that the highest role can browse every child's private record through normal daycare routes. Platform governance needs selected aggregate and administrative information; it does not imply unrestricted access to operational child data. Some service files retain older branches for super administrators, but the mounted route guards determine whether callers can reach those branches.

## 2.2 Daycare administrator

The daycare administrator manages their center's staff, children, classrooms, guardian relationships, reports, events, communications, finances and settings. They also perform approval actions such as reviewing pickup contacts and payment evidence. Their authority is still limited by daycare ownership, record state, subscription features and concurrency checks. Being an administrator of Center A never makes a Center B child valid input.

## 2.3 Caregiver and front-desk worker

A caregiver records information for children within the permitted assignment scope. Front-desk duty is an additional time-bounded permission: it names a staff member, an optional classroom, a start and end time, and whether attendance and pickup are allowed. A person can therefore be authenticated as a caregiver yet not have permission to release a particular child at that time.

The direct child assignment and the front-desk duty model solve different operational needs. A classroom caregiver knows the children they care for. A desk worker may cover arrivals or collections for a wider group during a defined shift. Permission is rechecked on the server when recording the action, not inferred solely from whether a button is visible.

## 2.4 Parent and authorized collecting adult

A parent account is provisioned through daycare administration. The public registration endpoint does not offer unrestricted self-registration as a parent. A parent can see their linked children, manage permitted care information, contact staff, read reports and events, use the AI guide, review bills and use the store when available.

An authorized collecting adult may be an application user with a guardian link, or an approved pickup contact without an application account. Merely writing a person's name in registration details does not create a login or authorize pickup. A request can remain pending, be rejected, be approved or later be revoked.

## 2.5 Multiple daycare workspaces

The current project supports a parent having separate accounts in multiple daycares. Matching email text alone is not sufficient to switch into another account. Login establishes which account credentials were verified. The switch operation checks the target account, active daycare and proof that the parent has verified that workspace; it can ask for the target workspace password when needed.

Switching returns a token and profile for the target account. The frontend must replace the active account context and clear information that belonged to the old one, including the cart and selected child. This is why account identity includes both user and daycare identifiers. A parent's children at different centers are not silently combined into a single unrestricted database view.

## 2.6 The four access questions

For any feature, ask: Is the person authenticated? Does their role allow this action? Does the record belong to their daycare and their permitted child or financial relationship? Is the action valid in the record's current state? Subscription feature checks may add a fifth question. Passing only the first check is never enough.

Sources: backend/src/app.js; backend/src/middleware/auth.js; backend/src/middleware/rbac.js; backend/src/modules/auth/auth.service.js; backend/src/modules/portal/portal.service.js; frontend/src/context/ChildContext.tsx.

# 3. Architecture: the frontend, backend and database

## 3.1 The main components

The frontend uses React, React Native, Expo and TypeScript. Browser-specific components provide the public website and management portals. Native screens provide the parent experience and some staff screens. The backend is a Node.js Express application. PostgreSQL stores the operational and platform records. Knex migration files define the sequence of database changes.

The backend is organized into modules rather than a collection of independent microservices. A module usually separates routing, validation, controller behavior and service logic. Some modules use a compact factory that combines several operations in one service file. The fact that modules share a process and database is important: transactions can protect changes across related records without a distributed transaction protocol.

{{diagram:architecture}}

## 3.2 What happens after a button is pressed

Consider Save report. The screen gathers the selected child, date, session, meals, activities and notes. The API client attaches the user's authentication and sends JSON. Express applies shared request controls. Authentication establishes the current account and daycare. Route-level validation rejects invalid fields. The service checks whether this person may report on that child. Database work inserts the header and related detail rows inside a transaction. The response returns the saved result, and the frontend updates or reloads its view.

If validation fails, no successful record should be displayed. If a uniqueness check rejects a duplicate session, the UI must show the conflict. If the network drops after the server commits, the result may be uncertain to the client; blindly repeating every write is not safe. Some workflows use idempotency keys to recover from this uncertainty.

## 3.3 Request pipeline

The application has a readiness gate, security headers, CORS handling, general rate limiting, body parsing, request logging and cookie parsing. It mounts public and authenticated routes, adds shared daycare restrictions, and ends with static frontend handling when configured, a not-found response and a centralized error handler. JSON request bodies have a configured 12 MB limit in the current app.

Readiness and liveness are separate. The health endpoints can show that the process responds, while readiness indicates whether the application is activated for traffic. During startup the API can return 503 with a retry hint. In production, database runtime verification and the instance coordination mechanism are part of activation.

## 3.4 Browser routing versus native routing

PortalGate.web.tsx selects the browser surface using the URL: landing, pricing, application status, contact, password/email access, operator, daycare admin, caregiver terminal, recovery or download pages. The current /app and /parent browser families lead to the download experience. Do not assume an old README screenshot means the native parent application is currently embedded at every browser route.

The native RootNavigator handles authentication, profile completion and the registered application screens. MainTabNavigator changes tabs according to role and effective package features. A hidden tab is a usability decision, while backend role and ownership checks enforce security.

## 3.5 External dependencies

The system can use an AI inference endpoint, SMTP email delivery, Expo push delivery and receipt-verification services. The fingerprint sensor connects to a staff browser through an Arduino and Web Serial. None of these dependencies should be confused with PostgreSQL itself. A failure in one external service must be interpreted according to the affected feature: an unavailable AI answer is different from an unavailable database.

Sources: frontend/App.tsx; frontend/src/portal/PortalGate.web.tsx; frontend/src/navigation; backend/src/app.js; backend/server.js.

# 4. The database and tenant isolation

## 4.1 Why records are related

Children belong to daycares and may belong to groups. Users have roles and daycare accounts. Guardian links connect users to children. Attendance, reports and health records refer to children. A report has meal and activity rows. An order has order items and payment information. An invoice has payment entries. These relationships allow the application to retrieve a coherent history and prevent records from referring to unrelated objects.

The relationship is more than a diagram. A guardian ID that exists in another center cannot be accepted merely because it is a valid integer. The database and service checks must preserve ownership across parent and child records. Composite ownership constraints and tenant integrity migrations support that requirement.

## 4.2 Tenant context

Authentication obtains the daycare from the verified account. The backend uses AsyncLocalStorage to carry that context through asynchronous request work. The tenant pool sets PostgreSQL transaction-local configuration values, including app.daycare_id and app.current_daycare_id. Row-level security policies can use that context to restrict rows.

The context is established for explicit transactions and for automatically wrapped standalone queries. The pool serializes operations on a client so that transaction setup and statements cannot accidentally interleave. It does not return an open or aborted transaction to the pool as a healthy reusable connection.

## 4.3 Separate database privileges

The project separates migration/provisioning credentials, the tenant application runtime and the control runtime used for authentication and governed platform operations. This separation matters because a row security policy is only effective within the privileges under which queries actually run. The startup verification checks runtime boundaries before serving normally.

Application authorization remains necessary. Database tenant separation does not distinguish every parent from every other parent in the same daycare. The service still checks guardian links, assigned caregivers, message recipients and invoice or order ownership. Tenant isolation and object authorization work together.

## 4.4 Transactions in everyday language

A transaction means that related database changes succeed together or are rolled back together. Family enrollment should not leave a child half-connected to a parent. Checkout should not save attendance without its verification evidence. A payment should not be recorded twice because two requests arrive at the same time. These are concrete reasons to use transactions, locks and unique constraints.

FOR UPDATE locks a selected record while a transaction decides and changes its state. Advisory locks coordinate logical operations such as a tenant-specific order key or schedule publication. A unique constraint is the final database guard against duplicate relationships or identities even when application checks race.

## 4.5 Versions and stale forms

Many edit requests include a version. Suppose two administrators open the same product at version 4. One saves and the record advances. The second request still says version 4, so the service can reject it instead of overwriting the first change. The user should reload and review the new data. This is optimistic concurrency control.

The same principle appears in child profiles, groups, events, orders, payment requests and settings. A 409 response often means the record or workflow changed. It is not automatically a server crash. A 428 on an older care-profile endpoint means the caller must use the newer versioned operation.

## 4.6 Migration history and normalization

The snapshot contains 80 migration files, including the 012a prerequisite and changes through 079. This is a source-file count, not proof of which migrations are applied to a deployed database. Migrations create and later alter tables, add constraints, functions, security policies, notification triggers and supporting indexes.

Using numeric IDs does not by itself prove normalization. The design must distinguish independent facts and their dependencies. For example, an order item's charged price records the price agreed at purchase; it is not interchangeable with the product's current catalog price. Keeping that historical value is necessary for correct invoices and reporting. Some migrations have intentionally constrained rollback behavior, so recovery should not be described as universally reversible.

Sources: backend/src/db/tenant-pool.js; backend/src/config/db.js; backend/src/db/runtime-policy.js; backend/src/db/tenant-integrity.js; backend/src/db/migrations.

# 5. Authentication, sessions and account recovery

## 5.1 Signing in

The active /api/auth/login route validates input and calls the authentication service. The service normalizes email, finds candidate accounts, compares the supplied password with stored bcrypt hashes and rejects inactive accounts or daycares. It signs a JWT with the user, role, daycare and authentication state. For verified multi-daycare parent accounts, the token also carries workspace proof.

The server does not accept a role from the login form as authority. On later requests, middleware verifies the token, obtains the current account and checks whether the authentication state remains valid. Changes to account state can therefore invalidate previously issued credentials. The historical shared operator credential is explicitly rejected by the source; it is not a supported deployment account.

## 5.2 Token lifetimes and client storage

The service default is 30 days for parents and 24 hours for other roles unless JWT_EXPIRES_IN changes it. These are source defaults, not a statement of the currently deployed setting. The frontend separates operator, portal and parent token storage keys to avoid accidentally reusing a session for the wrong surface. Native token handling uses SecureStore through the API client.

Browser code also stores tokens in script-readable storage. An HttpOnly cookie does not protect a separate token copy in localStorage. The correct defense explanation is that cookies and bearer tokens are supported by the implementation, with the browser-storage exposure still relevant. It would be inaccurate to claim that all browser credentials are inaccessible to JavaScript.

## 5.3 Logout and password changes

Logout calls the server and clears the client session. Server-side authentication state is important because clearing one browser's storage alone would not invalidate a copied token. Password change requires the current password, validates the new password and updates the account with security-state handling. New passwords have a minimum of eight characters and a maximum of 72 UTF-8 bytes; bytes matter because bcrypt has an input-length boundary and Ethiopic text may use more than one byte per character.

The account/profile screen and security forms translate errors into messages appropriate to the user. Invalid credentials during login should be presented as invalid credentials, rather than as an expired session that the person never established.

## 5.4 Email verification and reset codes

The email module handles code requests, verification and password reset. It creates a challenge record with a hash, expiry, account-state binding and attempt controls, and queues the message through the transactional email outbox. Confirming a code checks the stored challenge and current account before consuming it. A failed attempt is committed to the attempt counter so that rollback does not erase the protection.

Password reset can invalidate sessions and other reset challenges. The current multi-daycare behavior handles matching parent accounts carefully rather than treating every identical email as unlimited authority. The externally visible request response avoids simply revealing whether a particular address has an eligible account. Actual delivery depends on configured SMTP service; a queued message is not proof of inbox delivery.

## 5.5 Preview authentication, MFA and legacy recovery

The repository also contains daycare-auth, platform-auth, auth-security, mfa-auth and account-recovery modules. They implement a newer session/challenge model, OTP helpers, recovery controls and related tests. DAYCARE_AUTH_ENABLED is restricted by configuration to development or test; production activation of that preview is deliberately blocked until its remaining checkpoints are complete.

This means MFA-related source files must not be presented as evidence that every normal user currently signs in with MFA. A defense should first show the mounted route and configuration that selects a path. Likewise, the legacy forgot-password service includes development/test inbox delivery, while the active user-facing email-code screens use the email routes. These are related but distinct mechanisms.

Sources: backend/src/modules/auth; backend/src/middleware/auth.js; backend/src/config/daycare-auth.js; backend/src/modules/email/auth-codes.js; backend/src/modules/mfa-auth; frontend/src/api/client.ts; frontend/src/portal/api.ts.

# 6. Public website and daycare onboarding

## 6.1 Public pages

The public web surface introduces the product and its workspaces. PricingJourney presents the subscription selection and payment/application journey. ApplicationStatus allows a prospective center to check the application process. ContactAdminPage submits support inquiries. DownloadPage directs people toward the intended parent application experience. Language selection changes the displayed copy between English and Amharic.

Decorative animation and layout components belong to presentation; they do not change account authorization or payment decisions. The browser gate also provides explicit forbidden, not-found, session-expired, subscription-ended and payment-unavailable views. Those pages help explain a failure without pretending that a failed action succeeded.

## 6.2 Application staging

Registering a daycare creates an application workflow, not immediate unrestricted access to a live daycare. The service validates submitted center and administrator information and uses staging records so that review, payment and provisioning can be coordinated. Application status and platform approval are separate from logging into a provisioned daycare account.

The operator can inspect, approve, reject and, under the allowed state checks, purge applications. Approval uses a transactional provisioning path that creates the daycare and administrator from the reviewed application and accepted payment/terms. The state checks prevent a rejected or already-processed application being treated as a fresh independent request.

## 6.3 Accepted terms versus current advertising

A package catalog can change. An application or payment must preserve the terms accepted at the time: package, billing period, currency, price and included features. The system stores those terms with the subscription/payment workflow. Changing a catalog row is not the same as rewriting an existing customer's paid promise.

Older documentation talks broadly about automatic 30-day trials. The current subscription action explicitly rejects extending a trial with “Free trials are no longer offered,” and direct renewal is redirected to verified subscription payment. In a demonstration, explain the current paid application/payment behavior and effective subscription record. Legacy trial-state support remains in compatibility logic, but it does not mean new applicants are promised a free trial.

## 6.4 Status checks and support

Public application and payment status requests use their defined identifying information or session token rather than granting access based on a guessed record number. Public actions have rate limits. Support inquiries are stored for operator follow-up and may include an authenticated daycare context when available. Creating a support message does not itself email another person from this documentation task; it describes the application's own feature.

Sources: frontend/src/landing; backend/src/modules/saas/saas.routes.js; backend/src/modules/saas/saas.service.js; backend/src/modules/saas/subscription-payments.service.js.

# 7. Daycare administration, staff and classrooms

## 7.1 The administrator workspace

The admin surface brings together a dashboard, child and family registration, staff, classrooms, daily operations, communications, reports, finances and center settings. Some pages use a combined portal snapshot; others call their feature-specific APIs. A snapshot is a prepared bundle of related information for a screen, not an independent source of truth. The database remains authoritative.

DashboardAttention and SetupChecklist help the administrator notice incomplete setup or outstanding work. Charts summarize stored records. A chart is a view of selected data, not a separate calculation of who is authorized to act. Clicking into the underlying feature still goes through its server checks.

## 7.2 Staff account management

The users module lists and filters accounts, creates permitted accounts, reads details, updates allowed fields and changes status. The backend derives daycare scope from the administrator. Passwords are hashed before storage. Portraits and profile information are separate from password credentials. Status changes affect the account's ability to act, rather than erasing every historical record authored by that person.

Administrators cannot treat the staff screen as a way to manufacture a platform super administrator. Role creation and account editing are constrained by the service and validator. The current code also contains a separate daycare-users preview implementation; its test coverage should not be confused with the mounted users path without checking configuration.

## 7.3 Classroom creation and editing

A group represents a classroom or care grouping. The group service supports listing, creating, updating and deleting under the applicable checks. A lead caregiver can be associated with a classroom. Child assignment and group membership allow the UI to organize lists and allow announcement audiences to target an appropriate group.

Edits use current versions to avoid silently overwriting another administrator's work. A group cannot safely disappear while dependent records require it; the service checks its current relationships and uses the allowed deletion behavior. The exact database foreign keys remain the final reference for what can be removed or must be retained.

## 7.4 Assigning children to caregivers

Assignment verifies that the selected caregiver belongs to the same daycare and has the correct active role. The child also belongs to that daycare. A classroom selection is checked in the same way. These are not cosmetic dropdown restrictions: the service must reject a forged foreign identifier even when the name was never offered in the UI.

Assignment affects report and health access. A caregiver cannot simply enter another child number into a report request. Front-desk permission is separately evaluated for attendance and pickup. This prevents the inaccurate explanation that every caregiver can perform every operation on every child in the center.

## 7.5 Center profile and settings

Daycare profile pages expose center identity and permitted business/profile settings, including logo and the business tax identifier added by a later migration. These settings are distinct from the administrator's personal profile and from platform subscription terms. The portal service validates editable settings; the operator manages platform-level package policy through separate endpoints.

An updated logo can appear in account and workspace views. Upload processing and API validation determine which image formats and sizes are accepted. A profile change can trigger a resource refresh, but it does not authorize the caller to edit another center.

Sources: frontend/src/admin; frontend/src/portal/pages.web.tsx; frontend/src/portal/SetupChecklist.web.tsx; frontend/src/portal/DaycareProfilePage.web.tsx; backend/src/modules/users; backend/src/modules/groups; backend/src/modules/children/children.service.js.

# 8. Family enrollment and child records

## 8.1 Registering a family

The family enrollment form combines information that belongs together operationally: a parent account, child details, classroom/caregiver assignment, care fee, emergency contacts, care instructions and registration details. The backend accepts an existing parent identifier or validates a new parent's required fields and password. It validates the selected group and caregiver before saving the related data.

The enrollment transaction prevents a half-created family. If a required relationship or database operation fails, the transaction rolls back. The administrator receives a failure instead of a misleading success with missing guardian linkage. The server checks accepted subscription terms and enrollment rules where relevant; a client-side counter alone is not authoritative.

## 8.2 Child fields and their meaning

The child record includes name, date of birth, gender, enrollment status, assignment, optional photo, registration-document information, agreement flags and a possible monthly care fee. The enrollment status can be active, inactive or waitlist. These describe participation in care; they are not the same as a parent's account status or a daycare's subscription status.

Registration details can include a preferred name, address, marital-status information, a second parent's details and portrait, up to two pickup-contact descriptions, registration/start dates and office notes. Some of these fields are office information. A second parent's registration entry does not automatically become a second account, and a pickup name in that entry does not replace the approved pickup workflow.

## 8.3 Care instructions and emergency contacts

Care instructions categorize information as allergy, dietary, medical note or general guidance. These help staff identify practical needs. An emergency contact has a name, relationship and telephone number. A contact for emergencies is not necessarily the adult permitted to collect the child. The UI and explanation must preserve that distinction.

An administrator can manage these records through child-care operations. A linked parent has a constrained care-profile path. Parents cannot use it to grant themselves staff status, change the daycare or assign arbitrary caregivers. The server only updates explicitly permitted fields and collections.

## 8.4 Parent profile completion

The parent care-profile API returns the child, parent and a version hash. A hash is a reproducible fingerprint of the loaded data, not a biometric fingerprint. On save, the server locks the current account, child and guardian link, reloads the current data and compares that version. If someone else changed the profile, it returns a conflict so the parent can review the latest information.

When the parent marks the profile complete, the saved data must include child details and an emergency contact. Profile changes and collection replacements are committed atomically. The audit entry records which sections changed. Older replacement endpoints return 428 to direct callers to the versioned care-profile operation rather than silently overwriting another editor's changes.

## 8.5 Viewing and selecting children

ChildContext stores the selected child and the permitted child list. It uses linked children from the profile or fetches them through the parent API. When the account changes, old requests are prevented from updating the new account state and the cart is cleared. If a child is no longer in the allowed list, the app selects an available child or shows an empty state.

The selected child is a convenience for navigation. It is not proof of authorization. Every report, attendance or care request still needs server-side linkage checks. A user changing frontend state in a browser or app debugger must not gain another child's records.

Sources: backend/src/modules/children/children.validator.js; children.service.js; children.care.service.js; children.profile-save.js; frontend/src/screens/auth/ChildProfileWizardScreen.tsx; frontend/src/context/ChildContext.tsx.

# 9. Guardians and pickup authorization

## 9.1 Two guardian representations

A guardian link connects a user account to a child and records relationship and pickup_authorized. An additional pickup guardian request represents a collecting adult whose approval is reviewed separately and who may not have a login. The checkout request specifies one of these identities, not both. That avoids ambiguity about which adult was released with the child.

Seeing a child in the parent app and being authorized to collect the child are related but distinct permissions. The server checks the pickup authorization value and current status at release time. Removing a guardian link or revoking an approved pickup contact changes future access without rewriting old attendance evidence.

## 9.2 Requesting an additional collecting adult

A linked parent or permitted administrator enters the adult's name, relationship, phone and optional email. The service normalizes those values and associates the request with the correct child and daycare. The request uses a key and content hash so retrying the same request returns the original record; reusing that key for different details is a conflict.

A uniqueness check also prevents the same adult from accumulating duplicate pending or approved requests for the child. The created record is pending. It is visible for review, but it cannot be treated as an approved release identity simply because it is displayed in the list.

## 9.3 Review and revocation

An active daycare administrator reviews a current version of the request. Pending requests can become approved or rejected. Approved requests can become revoked. The backend locks the record, checks the version and allowed transition, saves the decision and records the review note and actor.

If another administrator has already changed the request, the old form cannot silently overwrite that decision. If a parent tries to approve their own request through a forged API call, the role check rejects it. At checkout, a formerly approved contact is checked again; yesterday's screenshot is not permission for today's release.

## 9.4 Example to explain orally

“A parent asks that an aunt collect the child. We first store a pending request. An administrator reviews and approves it. At pickup, staff select that approved aunt, perform the manual identity check and save release. The backend verifies that the approval is still active and belongs to that child and daycare. If approval was revoked, checkout fails.”

Sources: backend/src/modules/children/pickup-guardians.service.js; backend/src/modules/children/children.routes.js; frontend/src/screens/profile/AuthorizedGuardiansScreen.tsx; AddGuardianScreen.tsx; GuardianDetailsScreen.tsx.

# 10. Attendance and front-desk operation

## 10.1 Arrivals and absence

Attendance is a sequence of events, not just a checkbox on a child profile. The front desk records checkin or absent. The service requires an active child and a currently authorized staff account. It evaluates the applicable caregiver/duty scope, locks the child and examines the latest attendance event for the local daycare date.

The policy permits an initial checkin or absent. If attendance is already recorded, it rejects another ordinary arrival/absence action and directs the user toward a reviewed correction process. That wording is not proof that a complete correction UI exists. The current normal path deliberately avoids silently rewriting attendance history.

## 10.2 Checkout is a separate workflow

Ordinary attendance cannot be used to send event_type: checkout. The service rejects that and requires the pickup flow. Checkout is only valid when the latest same-day event is checkin. Once checked out, a second release request fails the state transition check. The current policy therefore does not implement unrestricted repeated in/out cycles in one day.

The date calculation uses Africa/Addis_Ababa. This matters near midnight: a UTC date and the daycare's local date can differ. Using a consistent local business day keeps attendance history, daily report dates and billing schedules understandable to users.

## 10.3 Front-desk assignments

An administrator creates a duty with staff member, optional classroom, start, end and attendance/pickup capabilities. The service validates a positive duration of no more than 16 hours, checks staff ownership and conflicts with active duties or approved leave, and saves an audit record. Revocation changes an active assignment to revoked and records when it happened.

Permission is time-sensitive. A staff member with can_pickup false cannot rely on having can_attendance true. A duty for one classroom is not automatically a duty for every classroom. A duty that ended is not a current release permission.

## 10.4 Workspace and history

The caregiver workspace returns the children and operational information permitted for that user. The admin snapshot can aggregate a wider center view and a bounded history window. Attendance endpoints provide child history, filtered lists and summaries; the parent history screen uses the selected linked child.

These displays help staff know who is present and help parents review recorded movements. They are not location tracking. An attendance event means an authorized person recorded an action in the application. Its accuracy also depends on the real procedure at the desk.

{{diagram:attendance}}

Sources: backend/src/modules/portal/policy.js; portal.service.js; portal.routes.js; backend/src/modules/attendance; frontend/src/portal/FrontDeskWorkspace.web.tsx; frontend/src/screens/attendance/AttendanceHistoryScreen.tsx.

# 11. Pickup: manual identity and fingerprint assistance

## 11.1 What a safe software release checks

The pickup service loads and locks the child, checks the current staff account and duty, checks that the child is active, checks the collecting adult's authorization and daycare, and requires a valid attendance state. It then validates the chosen identity-check method. Attendance, verification and audit records are saved together in a database transaction.

This is a good example of layered logic. Matching a name is not enough. Having a fingerprint slot is not enough. Being a caregiver is not enough. Every required condition must still be true when the release is committed.

## 11.2 Manual ID path

Staff choose an approved guardian, compare the person and their identification against the approved record, explicitly confirm identity and ID, and enter a reason or note of at least 12 characters. The backend requires those confirmations. The collecting adult can be an account-linked guardian or an approved non-account pickup contact.

The note explains the staff action. It should not be described as automatic machine verification of an ID document. The system records a human attestation: staff say they performed the check. Staff procedure and training remain part of the real-world workflow.

## 11.3 Fingerprint-assisted photo path

The browser reads a sensor match and obtains a slot number. It asks the server to identify a candidate for the selected child. The server checks active enrollment, authorized guardian linkage, unique slot ownership and daycare context. The dialog shows the registered adult and child photos. Staff must compare the person with the guardian photo and explicitly confirm.

The request includes slot_id, identity_confirmed, photo_confirmed and a photo_revision hash. The server rechecks the registered photo and rejects a stale revision. A missing photo requires the manual ID path. This prevents confirmation against a record that changed after lookup, although a hash of a stored remote image URL does not detect changed image bytes behind the same URL.

## 11.4 The exact trust limitation

The Arduino's messages and the browser's claimed slot are not authenticated evidence of fresh capture. A modified request could claim a slot without a real scan. The current method named biometric in the checkout record means fingerprint-assisted staff photo confirmation. Its audit metadata explicitly distinguishes browser_reported_scanner evidence from staff_photo_confirmation.

The standalone biometric verification service deliberately returns 503 until a trusted scanner provider exists. A future authenticated bridge would need device identity, a short-lived challenge, binding to the child/daycare/staff action and one-use server consumption. That is future design, not implemented proof. Do not describe the prototype as independent server-side fingerprint matching or liveness detection.

## 11.5 After successful release

Only a successful database commit should produce the frontend success state. The backend publishes a pickup event to linked parents after the transaction. Stored notification triggers and the notification inbox also support pickup visibility. A save failure leaves the release unconfirmed in the UI; a network uncertainty should be resolved by checking current attendance rather than assuming success or creating another release.

Sources: backend/src/modules/portal/portal.service.js; backend/src/modules/portal/pickup-photo.js; backend/src/modules/biometric/biometric.service.js; frontend/src/portal/PickupVerification.web.tsx; reviews/PICKUP_WORKFLOW.md.

# 12. Fingerprint hardware, enrollment and maintenance

## 12.1 The physical chain

The R307S sensor captures and matches fingerprints. The Arduino runs a sketch that exchanges commands with the sensor and sends text responses over USB serial. The browser's Web Serial API connects to the Arduino. Ankelba stores an association between a sensor slot and an authorized adult; the current enrollment API does not accept raw fingerprint templates as ordinary reference_data.

The fingerprint template remains in the sensor's storage in this workflow. A slot number is simply a storage position. Slot 7 is not automatically user 7. If the sensor is replaced or reused, its slots and the application's associations must be reconciled.

## 12.2 Connecting and readiness

The browser requests permission to a serial port. It sends STATUS and waits for the expected handshake and sensor-ready information. A port being open is not enough to mark the scanner ready. Unsupported browser features, a busy port, an unplugged cable, sensor errors and timeouts are separate failure states.

The serial manager handles streams, pending responses, cancellation and cleanup so a disconnected port can be reopened. It parses capacity and guards the supported slot range. The current web/backend workflow uses the bounded 1–300 range even when a sensor may report a larger physical capacity. A larger capacity does not automatically expand valid application slots.

## 12.3 New enrollment

An administrator selects an active approved guardian and an available slot. ENROLL asks the adult to place, lift and place the same finger again. The sensor stores the template only after its own enrollment sequence succeeds. The backend then records the slot association, rechecking administrator status, daycare ownership and conflicting active associations.

Occupied slots are not blindly overwritten. If the hardware save may have succeeded but the database association failed, the state is uncertain. Repeating enrollment or deleting the slot without checking can lose information. This is an example of why a transaction in PostgreSQL cannot make a physical sensor operation atomic with the database.

## 12.4 Recovering an existing fingerprint

The enrollment dialog can scan an existing fingerprint and link its returned slot to the selected guardian after an explicit administrative review. Recovery is intended for a template already on the device, not for guessing who owns an arbitrary occupied slot. It rejects conflicting ownership or inappropriate replacement of an active enrollment.

The operator must understand the actual adult and device being used. Database uniqueness inside a daycare does not authenticate which physical sensor supplied a slot or solve every risk from using one sensor across several tenant contexts.

## 12.5 Revoking a link and deleting a template

Revoking the application's biometric reference requires an active daycare administrator and their password. The backend checks the guardian link and marks that adult's active references in the daycare inactive, returning the freed slot information. That is a database operation; it does not by itself erase the physical sensor template.

The ClearSlots page separately offers hardware slot inspection, single-slot deletion, database-only reset and a convenience cleanup of slots in the 1–20 range not listed as occupied in the current daycare. Hardware deletion requires the expected exact acknowledgement. “Unlinked in this daycare” is not proof that a physical slot is unused by another center or old test. The page's cleanup logic therefore needs informed device ownership and reconciliation; it is not a global hardware authorization system.

One current edge case deserves accurate explanation: the combined reset flow revokes the database association first. If the sensor is disconnected in that path, physical deletion may not run even though its success text refers to both operations. Treat database and hardware outcomes separately when demonstrating or diagnosing this feature. This guide documents that behavior; it does not change it.

## 12.6 Demonstration evidence

Simulated serial tests verify parsing and state handling. They do not measure real sensor accuracy. A hardware demonstration should separately show connection, enrollment, matching, no match, cancellation, disconnect/reconnect and manual pickup fallback with a consenting adult. Neither source inspection nor this PDF performs those physical checks.

Sources: hardware/arduino-fingerprint/ankelba_fingerprint/ankelba_fingerprint.ino; hardware/arduino-fingerprint/README.md; frontend/src/services/biometricSerial.ts; frontend/src/portal/BiometricModals.web.tsx; ClearSlotsPage.web.tsx.

# 13. Daily reports, meals, activities, sleep and photographs

## 13.1 Creating a report

The report composer gathers the child, report date and session, meals, activities and care notes. A caregiver must be assigned to the child. The administrator path can supply the reporting caregiver subject to the stored relationships and validation. The server derives the daycare from the child/account context rather than trusting a daycare ID sent by the form.

The report header stores session, mood, sleep duration, sleep notes, sleep photo, overall photo and observations. Meal rows contain type, description, portion and optional photo. Activity rows contain learning/play type, description, location and optional photo. These related rows are inserted in a transaction so the report is not partially saved.

## 13.2 Two sessions, not one unrestricted daily record

The current sessions are midday and end_of_day. Uniqueness is child + date + session. A child can have one midday report and one end-of-day report on the same date. A duplicate in the same session is rejected. This is a specific correction to older documentation that said simply “one report per day.”

The default date is based on Addis Ababa time and the default session is end_of_day. The UI may emphasize breakfast, lunch and afternoon snack, while the validator also permits morning_snack and dinner. A defense should distinguish the form's convenient presentation from the full allowed data model.

## 13.3 Required content and optional photos

A meal or activity entry needs a meaningful description or a photo; a completely empty entry is rejected. Portions can be good, fair, poor or none. Mood values include happy, calm, fussy, tired and excited. Sleep duration is a non-negative number of minutes. These values standardize reporting enough to read and summarize while still permitting narrative notes.

Photos can belong to meals, activities, sleep or the overall report. Later migrations add these capabilities. The service has compatibility logic for older schemas, but it refuses to silently discard requested capabilities when necessary columns are missing. Missing migrations should produce an explicit unavailable/error response for the affected photo or session operation.

## 13.4 Parent reading experience

The parent home and report lists show concise summaries. FullDailyReportScreen loads the complete report and associated details. Photographs can be expanded for viewing. History screens let the parent choose prior reports. The API checks child linkage and tenant scope; a photo is part of the protected report response, not permission to browse every child's media.

Report lists can return indicators such as has_photos without returning every full image in every summary. This reduces unnecessary payload in the list and lets the detail screen do the heavier work. Parent-facing photos and portraits should come from saved records, with appropriate fallback presentation when absent.

## 13.5 Completion monitoring

Administrators can inspect submitted reports and reporting coverage through the reporting/dashboard views. A missing report means no matching saved report was found for the relevant scope and period; it is not proof that no care occurred. This distinction helps explain why the system supports accountability without claiming to observe the physical daycare automatically.

Sources: backend/src/modules/reports; backend/src/db/migrations/063_daily_report_sessions_and_photos.js; 067_report_meal_photos.js; 071_report_activity_and_sleep_photos.js; frontend/src/portal/DailyReportComposer.web.tsx; frontend/src/screens/profile/NativeDailyReport.tsx; frontend/src/screens/reports.

# 14. Health observations and incidents

## 14.1 Recording an observation

Staff choose health or incident, enter a description, optionally choose low/moderate/high severity and indicate the parent-notified state. The service checks the child and daycare and restricts a caregiver to their assigned child. It saves the observation with the recording user and returns a reporting-only disclaimer.

This feature records what staff observed and communicated. It does not diagnose an illness, prescribe a medicine or replace an emergency response procedure. The application's meaning is operational: “This was recorded for this child by this staff account.”

## 14.2 Parent notification and follow-up

The application can list a child's health history and mark the parent-notified state through the permitted operation. Staff notification counts include records still marked unnotified. Database-triggered push classification and realtime refresh support timely visibility, but parent_notified, push queued, push delivered and parent personally contacted are not identical facts.

The parent health-notices screen displays authorized records. Severity influences presentation and notification handling. Exact device delivery depends on registration, preferences, valid sessions and provider availability. A high-severity saved record does not guarantee that a person saw their phone immediately.

## 14.3 Implementation boundary

The health creation code inserts the record, then writes its audit entry and publishes a resource refresh. It should not be described as using the same single all-or-nothing audit transaction as every checkout or family operation. When discussing reliability, describe the actual operation rather than claiming all modules share identical atomic behavior.

Sources: backend/src/modules/health; backend/src/db/migrations/059_health_push_classification.js; frontend/src/screens/health/HealthNoticesScreen.tsx; backend/src/modules/notifications.

# 15. Messages, announcements, meal plans and urgent alerts

## 15.1 Direct messages

A message has sender, recipient, optional subject, body and timestamps. The service checks that the recipient exists, is active and belongs to the same daycare. Parents may message daycare staff; the current rule is broader than “only the assigned teacher.” It does not offer unrestricted parent-to-parent messaging. Listing messages restricts the account to the appropriate conversation records.

The chat interface groups conversation items, displays registered portraits or fallbacks, tracks unread state and updates when messages arrive. Reading a message uses a server operation that validates the current recipient. A read receipt reflects an application action; it should not be presented as proof of comprehension.

## 15.2 Realtime chat details

WebSocket events provide new-message, read and typing updates. Typing is transient and is authorized against the permitted recipient relationship. Message content is stored through the normal service; a typing event is not a stored message. Reconnecting should reload current data so that a missed live event does not become the only copy of a message.

The system's PostgreSQL notification bus can relay events between backend instances. The current account is reauthenticated before sensitive delivery. A socket opened yesterday must not continue receiving private information after its account or authorization becomes invalid.

## 15.3 Administrator message oversight

The administrator has a separate messages/oversight endpoint and MessageOversight view to review communications within their daycare. This is distinct from a parent's personal inbox. Platform operators do not gain this private daycare access through ordinary platform administration. Explain the oversight feature honestly rather than describing every staff-parent conversation as invisible to the center administrator.

## 15.4 Announcements and audiences

An administrator publishes an announcement with title, body, type, audience, optional group and optional expiry. Audience filtering determines which parents or caregivers can retrieve it. Parent group visibility depends on linked children. Caregiver group visibility considers assignments, leadership and applicable duty records. A direct announcement-detail request uses the same feed visibility policy rather than exposing an item merely because its ID is known.

The request_key and content hash protect repeated submissions. If the same request is retried, the original announcement can be returned. If a key is reused with changed content, the server rejects it. Expired announcements are filtered from normal retrieval.

## 15.5 Meal plans

A meal plan is represented as a particular announcement type, not a separate meal-consumption record. The meal-plan endpoint can filter the authorized feed for a classroom. A plan says what the daycare intends to serve. A report meal says what was recorded for a particular child. Keeping those concepts separate avoids treating a planned lunch as evidence that the child ate it.

## 15.6 Urgent alerts

The current alert creation route is administrator-only. Alerts carry a title, urgency and recipient scope, optionally targeting an individual. The listing service applies audience rules. The notification inbox tracks which authorized alerts a user has marked read. Alert creation may be allowed through subscription-expiry care exceptions, but authentication, role and ownership restrictions still apply.

Sources: backend/src/modules/communication; frontend/src/portal/CommunicationWorkspace.web.tsx; ChatInbox.web.tsx; MessageOversight.web.tsx; frontend/src/screens/messages; backend/src/modules/realtime.

# 16. Calendar, events and reminders

## 16.1 Event lifecycle

An administrator creates a holiday, meeting, activity day, special program or closing date. The event has a title, date, optional time and description. The service stores it in the daycare context. The calendar and detail screens retrieve permitted events and show the relevant information to parents and staff.

Editing requires the current version. Cancellation is a state change with a version check, not an invitation to erase all knowledge of the event. If another administrator changed the event after the form opened, the server can return a conflict. The UI must reload before applying a new decision.

## 16.2 Personal reminder selection

The preferences service can store whether a user enabled a reminder for a particular event. Before doing so, it checks that the event belongs to the daycare and has not been cancelled. It adds or removes the event identifier in that user's preferences. This means the preference is per account, not a global event setting affecting every parent.

Storing a reminder preference is only one part of reminder behavior. Do not claim that every preference creates a scheduled push alarm at a specific time unless that scheduling path is separately shown. Event creation/change notifications and personal reminder selection are related but different features.

## 16.3 Calendar example

“The administrator publishes a parent meeting for Friday. Parents see it because their account belongs to the same center. A parent can open the description and choose the reminder option. If the administrator changes the time, the current event record changes; the system refreshes authorized views. If the event is cancelled, it is treated as cancelled rather than as a normal upcoming meeting.”

Sources: backend/src/modules/events; backend/src/modules/notifications/preferences.js; frontend/src/screens/calendar/CalendarScreen.tsx; EventDetailScreen.tsx.

# 17. AI Parent Guide: questions, context and fallback

## 17.1 What the feature is for

The AI Parent Guide answers everyday questions about daycare preparation, routines, simple play, clothing and food ideas. AI means Artificial Intelligence; here it mainly refers to an external language model generating text from instructions and a question. The team did not train a new language model in this repository. The team's work includes the interface, context controls, session history, provider wrapper, safety redirection and fallback behavior.

The guide is not a pediatric diagnosis service. Its disclaimer and safety handling are part of the product behavior. A reader should distinguish a model-generated answer from prepared guidance selected by application rules.

## 17.2 From question to response

The parent enters a question and may use a selected child and chat session. The server determines English or Amharic from the request and account preferences. It verifies ownership before using a requested chat session. A new conversation can be created and titled from the question. It retrieves up to five recent prior interactions from that user's session to preserve conversational context.

The system classifies the question using a deterministic safety classifier. Deterministic means the code follows defined patterns/rules; it is not a separately trained medical model. Questions matching the medical/safety redirection path receive prepared redirection without calling the external AI provider. The interaction can still be stored with its source label.

## 17.3 Child context and consent

If the requested child is linked to the parent, the service can load age, allergies and dietary instructions. It derives a local child context used in the response/fallback. The external provider context is narrower: age and allergy/dietary information are included only when the saved food.ai_consent setting is true. The constructed provider context excludes the child's name and database identifiers.

This is data minimization, not a promise that no personal information ever leaves the system. The question itself and recent conversation text are sent to the provider on that path, and the parent could type identifying details. Consent-controlled structured context and unrestricted free-text content must be explained separately.

## 17.4 Provider connection and output checks

The current provider wrapper uses NVIDIA configuration variables and a configured model, with an optional fallback model. The source supplies a default model identifier, but the deployed environment can override it. The provider call has a total timeout budget, bounded concurrent requests and temporary failure blocking. It does not cache and share answers between families.

The prompt asks for short practical responses and prohibits medical diagnoses, treatment instructions and medication dosages. The wrapper rejects malformed or truncated results. The service also rejects overly long results and certain unsafe play-material suggestions. These are limited program checks, not proof that every possible answer is safe or factually correct.

## 17.5 Prepared guidance when AI is unavailable

If the key is missing, the provider times out, rate limits, rejects the request or returns an unusable answer, the backend selects prepared topic-based guidance. It has branches for counting, clothes/weather, packing, routines/sleep, meals and play, plus a general fallback. The response labels source as prepared_guidance and provider_connected as false.

This fallback still needs the application backend. It is not proof that the phone can operate with no network. “AI provider unavailable” and “backend unreachable” are different failures. The app's active screen can show a request error if the backend itself cannot be reached.

## 17.6 Sessions, history and deletion

The AI module supports listing sessions, creating a session, retrieving interaction history and deleting an owned session. Queries bind history to daycare and user. Responses record source/model information so the system can distinguish provider output from safety redirects or fallback. Persistence failures are handled by the service; a returned answer should not be assumed to prove every historical write succeeded.

{{diagram:ai}}

Sources: backend/src/modules/ai-guide/ai-guide.service.js; provider.js; safety-classifier.js; ai-guide.routes.js; frontend/src/screens/ai/AIGuideScreen.tsx; backend/src/modules/notifications/preferences.js.

# 18. Store catalog, cart and ordering

## 18.1 Package access and catalog

The store is one of the four Plus features. The effective feature policy is checked by the server and exposed to the frontend. Parents on an account without the shop feature do not receive a working shop simply by opening a hidden screen. Product access and write operations still require the correct daycare and role.

Administrators create categories and products with name, description, price, stock quantity, availability and optional picture. Prices cannot be negative and stock quantities are non-negative integers. Categories belong to the daycare. Editing products requires a version so one administrator cannot silently overwrite another's stock or description changes.

## 18.2 Pictures and availability

The product form uses local image selection, processing and preview. Invalid files produce an error while preserving a previous valid picture. Saving is blocked while image processing is incomplete. The backend validates the image representation instead of trusting the browser preview. Parent product thumbnails and cart views read the saved product image.

Unavailable or out-of-stock products should not become valid orders merely because they remain in an old cart. A cart is temporary frontend state. The authoritative product availability, quantity and price are read again by the server when the order is placed.

## 18.3 Cart behavior

The parent can add products, change quantities and remove items. ChildContext keeps the cart and derives a displayed total and item count. Quantity helpers clamp invalid values. The cart is cleared when the account or daycare changes so that products from Center A are not submitted as Center B purchases.

The displayed total is informative. The backend calculates the actual order total from current product records; it does not accept a client-supplied final price as truth. If an item changed while the parent was browsing, the order process must evaluate the current data.

## 18.4 Placing the order

The request sends product identifiers, quantities, a note and an idempotency key. The service locks the relevant data, verifies products and stock in the tenant, combines/handles repeated product references as defined by its logic, calculates prices, reduces stock, inserts the order and order items, creates the payment record and commits the transaction.

Order items preserve the unit price charged at purchase. If a uniform's price changes tomorrow, yesterday's order total must remain explainable. The idempotency mechanism protects a retry from subtracting stock twice. Reusing a key with different content must not create an ambiguous transaction.

## 18.5 Zero-price items and payment state

The product validator allows zero-priced items. The order/payment logic therefore distinguishes no-charge orders from genuine cash or bank receipts. A no-charge record must not be presented as a bank transfer or platform revenue. For positive amounts, the order has a payment state separate from its fulfillment state.

Order history displays the saved order and its progress. Parents see their orders; administrators manage their daycare's orders. The order confirmation screen should be based on the successful API result rather than a locally fabricated success.

Sources: backend/src/modules/store/store.service.js; store.validator.js; store.routes.js; frontend/src/context/ChildContext.tsx; frontend/src/utils/cart.ts; frontend/src/screens/store.

# 19. Order fulfillment, cash payment and refunds

## 19.1 Fulfillment state machine

A state machine is a set of allowed states and transitions. The normal order sequence is placed → confirmed → ready_for_pickup → collected. Cancellation is available from certain uncompleted states. Collected and cancelled are terminal for the normal fulfillment path. The server does not accept arbitrary jumps simply because the form can send a string.

The update includes the current version. The service locks the order and rejects stale or invalid transitions. A refunded order is closed to ordinary status edits. The separation between fulfillment and payment is deliberate: “ready” means the goods are prepared, not necessarily that money has been received.

## 19.2 Recording cash at the daycare

To mark a positive order paid, the administrator confirms the exact amount received and provides the required payment reason/confirmation. The server compares that amount to the order total, rejects unresolved pending-payment conflicts and updates the corresponding payment record with cash-confirmed evidence.

Collection requires paid status. A paid record cannot be turned back into unpaid through the normal edit operation. Reversing a financial event requires an explicit refund workflow with retained evidence. This prevents a casual status change from erasing the meaning of a completed transaction.

## 19.3 Cancellation and stock restoration

When a valid unpaid order is cancelled, its quantities are returned to stock inside the same transaction. Product locking uses a consistent order to reduce deadlock risk. A repeated cancellation must not restore stock again. Paid or pending positive-value orders must have payment/refund issues resolved first.

This is why stock is not changed only in the frontend. Two administrators or concurrent orders can affect the same product. The database transaction establishes which stock change actually occurred.

## 19.4 Recorded cash returns

The refund service records a full cash return for an eligible paid cash order. It requires the order version, amount, original payment reference, refund reference, actual return time, reason, explicit confirmation, stock disposition and an idempotency key. It checks that the amount and original evidence match the order and that a refund is not already recorded.

Stock disposition distinguishes goods not handed over, goods returned to stock and goods not restocked. The record preserves the original payment and creates refund evidence; it does not send money through a bank API. A refunded amount in analytics is based on the recorded return, not proof that Ankelba performed the physical cash handover.

## 19.5 Disabled gateway and development demonstration

The payments module reports online_enabled: false. Direct initiation and webhook processing return PAYMENTS_UNAVAILABLE/503. Therefore the project must not be presented as having a completed live Chapa checkout merely because older text names Chapa or an environment variable exists.

A separate demo payment is allowed only when NODE_ENV is development and ENABLE_DEMO_PAYMENTS is true. It labels the operation simulated and records that no money moved. Analytics excludes demo shop payments from actual collection totals. Receipt-based bank confirmation, described next, is a separate implemented workflow.

{{diagram:orders}}

Sources: backend/src/modules/store/store.service.js; store-refunds.service.js; backend/src/modules/payments/payments.service.js; frontend/src/portal/OrderHistory.web.tsx.

# 20. Care fees, invoices and parent bills

## 20.1 What an invoice means

An invoice is a request for payment. It records what is owed, for which child, why, when it was issued and when it is due. A payment is money recorded against that invoice. The outstanding balance is invoice amount minus payments already applied. An invoice is not proof that money was received.

An administrator can create a one-off care_fee, registration_fee, store_supplies, late_pickup or custom invoice. Input includes child, optional parent, title, positive amount, due date, notes and an optional billing period. The backend checks that the associated child/parent relationships are appropriate for the daycare.

## 20.2 Monthly generation

The administrator can generate monthly care-fee invoices for a YYYY-MM billing period. The service uses the child's care fee or the relevant default according to its logic and avoids duplicate monthly charges for already-invoiced children. The operation is distinct from the Plus automatic scheduler: a manual monthly generation button still requires a person to run it.

The current manual service has a defaultFee fallback of 3500.00 when no value is supplied. That is a software default, not a researched recommended daycare price. In a demonstration, explain the actual configured/input fee and the child's stored fee rather than presenting the default as a universal rate.

## 20.3 Payment entries and receipts

The administrator can record cash_at_daycare payments through the finance route. The service validates the current invoice, amount and remaining balance, saves the payment and updates the invoice state. Partial payments and the outstanding balance are represented separately from the original billed amount. A receipt/reference gives an identifiable record of the payment entry.

Parents can view linked children's bills and associated receipts through the parent billing endpoint. They cannot retrieve an unrelated child's invoice by changing a number. Their bank-receipt payment requests use the separate daycare-payments workflow rather than directly writing arbitrary finance records.

## 20.4 Overview and due notices

The finance overview aggregates billed, collected and outstanding information. A due worker scans for the relevant due/overdue billing conditions and queues notifications. Timing and delivery settings affect when a person sees the notice. An overdue label means the invoice's due date and balance meet the program's condition; it does not authorize a payment withdrawal.

Sources: backend/src/modules/finances/finances.service.js; finances.routes.js; due-worker.js; frontend/src/portal/DaycareFinances.web.tsx; frontend/src/screens/finances/ParentBillsScreen.tsx.

# 21. Receipt-based payments to a daycare

## 21.1 Receiving-account setup

The daycare administrator configures enabled receiving accounts for Telebirr, Commercial Bank of Ethiopia and Bank of Abyssinia. Settings include holder and account number, current version and a reason for change. The service validates complete provider-appropriate values and stores a new settings version. These accounts receive daycare fees/orders; they are not the platform's subscription receiving accounts.

Parents retrieve only the enabled receiving-account information needed to make a transfer. The application does not initiate that transfer on their behalf. The person pays through the external bank/wallet process and returns with evidence.

## 21.2 Creating a payment request

A parent selects an owned invoice or order and a provider. The server locks the target, calculates the amount currently owed and stores a request with an exact amount, currency, payer name, receiving-account snapshot, validity window and request key. Existing active requests are reused or block a conflicting new payment attempt.

The current request window is five minutes. Evidence timing also uses the target's allowed start boundary, including the order-specific tolerance. The stored receiving-account snapshot matters: an administrator changing bank settings later must not silently rewrite the destination against which an earlier transfer is assessed.

## 21.3 Supplying evidence

The parent submits either a reference/link or an image, together with the current request version and any provider-required suffix. The schema requires one proof input, not both. Image handling verifies base64 and actual PNG/JPEG signatures and enforces the size limit. The image parser extracts a candidate receipt reference using OCR/QR support; ambiguous or unreadable content does not become a successful payment.

Provider formats differ. CBE supports the defined receipt links/reference forms. Bank of Abyssinia needs a reference and five-digit suffix. Telebirr uses its reference format and normalized phone account handling. The system does not treat an arbitrary pasted URL as a universally trusted bank receipt.

## 21.4 Verification versus text extraction

OCR reads characters from a picture. Verification compares authoritative/provider evidence with the expected transaction. Checks include completion status, amount, currency, receiving name/account, reference and time. The daycare flow additionally checks the payer against the registered name. Missing or mismatching fields lead to rejection/review rather than a paid result.

The receipt extractor runs expensive work in a worker thread, with a cap of two concurrent scans and a 20-second timeout. This avoids blocking the Node request loop indefinitely. That worker thread is different from the recurring email worker: it is created for a bounded processing job.

## 21.5 State transitions and reconciliation

The request states include awaiting_proof, checking, review_pending, verified_unapplied, applied, rejected, expired, resolved and cancelled. A checking lease allows interrupted verification to be recovered into review rather than remaining stuck forever. applied means verified evidence has been attached to the target payment. verified_unapplied means the receipt was confirmed but the bill/order changed so automatic application was unsafe.

For example, another parent may have paid the invoice balance while this request was being verified. The system should preserve the receipt evidence and require reconciliation; it must not tell the person to pay again or attach the same money twice. Permanent reference claims prevent the same transfer being reused as new money in another request, subject to the scoped ledger rules.

## 21.6 Cancellation, review and resolution

An unpaid request with no submitted/verified proof can be cancelled with explicit acknowledge_unpaid and a current version. Cancellation is not a refund. Once proof exists, the user must use review/resolution rather than erase the uncertain payment.

Administrator approval requires detailed evidence: verified reference, confirmed amount and receiver, payment date, payer/timing confirmations and a reason. Independent resolution records what was decided and preserves reference claims. It does not move money. The user-facing status messages deliberately distinguish “verified but not applied” from “unpaid.”

{{diagram:receipts}}

Sources: backend/src/modules/daycare-payments/service.js; receipt-evidence.js; receipt-extractor.js; receipt-extractor-worker.js; frontend/src/screens/payments/ReceiptPaymentCard.tsx; frontend/src/portal/DaycarePaymentManagement.web.tsx.

# 22. Subscription packages and access after expiry

## 22.1 Standard and Plus

A subscription is the daycare's accepted access agreement with the Ankelba platform. The current feature keys are shop, business_analytics, billing_automation and staff_scheduling. The code uses premium as an internal code for the product displayed as Plus and also recognizes the plus alias. Standard does not acquire those four features merely because the UI contains their components.

Effective features depend on the daycare being active, valid accepted terms, allowed subscription status and the applicable end date. The accepted feature snapshot can further restrict the package defaults. The API returns effective features so the frontend can present appropriate navigation and upgrade messages.

## 22.2 Package catalog and terms

The operator can update package name, description, capacity, monthly/six-month/annual prices and availability using versioned requests and reasons. Existing accepted terms are preserved separately. Currency is ETB in the constructed subscription terms. The exact current commercial prices live in stored configuration, so this guide does not invent or hard-code a price list as a permanent fact.

Capacity values and current active enrollment are part of relevant subscription decisions. Some historical migrations changed capacity policy. Explain the current accepted terms and checks rather than assuming every historical migration name remains the current business rule.

## 22.3 Expiry does not block every care action

The shared subscription middleware permits reads and explicitly identified care/settlement writes after expiry. Examples include attendance, checkout, duty assignment, health records, relevant alerts and selected existing financial settlement operations. It still requires authentication and a valid daycare account. Feature-specific middleware can add further restrictions.

Other writes return SUBSCRIPTION_EXPIRED when the end date has passed. This preserves essential operational paths while requiring renewal for full access. It is inaccurate to say either “expiry locks everything” or “expiry changes nothing.” The safe-write list is the precise implementation reference.

## 22.4 Cancellation and resumption

Cancelling renewal intent is different from deleting a daycare or reversing a completed payment. A cancelled subscription may retain the already-paid term until its end according to effective-feature logic. Resumption changes the permitted renewal state and is recorded with the required reason/version checks. Existing financial obligations and audit history are not simply removed.

## 22.5 Scheduled package changes

A future package change stores the new accepted terms and effective date at the current term boundary. Payment for that future change is bound to the change and period. The activation worker checks when it becomes due. It can mark the change blocked if the center is inactive, cancellation prevents activation, enrollment exceeds accepted capacity or the paid period has already ended.

This protects a paid current term from being rewritten immediately and avoids applying money to the wrong period. Cancelling a future change with submitted or verified money requires reconciliation, not merely deleting a pending row.

Sources: backend/src/modules/saas/package-features.js; subscriptions.service.js; subscription-changes.js; subscription-change-worker.js; backend/src/middleware/subscription-access.js; frontend/src/context/PackageFeaturesContext.tsx; frontend/src/portal/SubscriptionViews.web.tsx.

# 23. Platform subscription payments and renewal

## 23.1 Why this is separate from parent payments

A parent pays the daycare for care or products. A daycare pays the platform for its subscription. These use separate targets, receiving-account settings, permission boundaries and ledgers. Platform revenue is not the sum of all parent invoices. In the defense, draw two arrows: parent → daycare and daycare → platform.

The public pricing journey creates a subscription payment intent for accepted package terms. Renewal intents are created by a daycare administrator for their center. A payment session has its own secret token; knowing its UUID alone is not authorization to inspect or mutate it.

## 23.2 Receipt comparison

The subscription service uses provider-specific reference handling and a Veritas client to obtain/normalize evidence. It evaluates transaction status, currency, transferred amount and fees where relevant, receiving account/name, reference and timing against the intent. Canonical reference handling makes equivalent forms of the same receipt recognizable to the ledger.

The exact matching policy is implemented in evaluateVerifiedPayment and related helpers. A local name-and-amount test mode exists only as a development condition and is warned about at startup. It must not be described as full production verification. A screenshot alone is not sufficient proof of a paid subscription.

## 23.3 Verified and consumed

A verified intent means the evidence passed the necessary verification path. Consumed means that verified payment was applied to provisioning/renewal according to the workflow. Replaying an already-consumed renewal returns its prior result rather than adding another period. Reference claims protect against using one transfer for multiple subscriptions.

Verification can leave a case awaiting review or resolution when evidence or application state is uncertain. Operator review actions require reasons and version checks. Payment recovery can help the user resume an existing session through the implemented recovery flow; it should not create a new financial claim for the same transfer.

## 23.4 Renewal date calculation

addBillingPeriod adds one, six or twelve calendar months, preserving the local time and using the original day anchor where possible. If the target month has fewer days, it clamps to that month's last day. That is different from adding a fixed 30 days for every month.

Normal renewal extends the accepted period. If the subscription is overdue by more than a period and a normal extension would still leave it expired, an explicit operator restart authorization/resolution is required. This prevents the app from silently inventing a new start date after the customer has paid against different expectations.

## 23.5 Operator workbench

The operator can list payment intents by state/provider, review uncertain evidence, record independent resolution, manage receiving accounts, authorize overdue restart, apply eligible payment and recover a session. The old direct plan-change route returns a conflict directing callers to the subscription workbench so accepted terms and reasons are preserved.

Unpaid sessions can be cancelled only under their allowed conditions. Confirmed/submitted money cannot be made to disappear through a cancel button. As with daycare receipts, the application's bookkeeping does not itself initiate a bank transfer or cash refund.

Sources: backend/src/modules/saas/subscription-payments.service.js; subscription-payments.routes.js; subscription-banks.js; veritas-client.js; subscriptions.service.js; frontend/src/landing/PricingJourney.web.tsx; frontend/src/portal/SubscriptionViews.web.tsx.

# 24. Automatic billing and reminders

## 24.1 The purpose of automation

Automatic billing creates scheduled monthly care-fee invoices and reminder work from reviewed settings. It is a Plus feature. Automation means a background process performs a defined operation when conditions are met; it does not mean the app decides arbitrary prices or withdraws funds automatically.

Settings include enabled state, generation day, due day, default fee, discount percentage and reason, reminder days before/after the due date, and in-app/email reminder choices. Generation and due days are limited to 1–28 so every month has those days, with due day not before generation day.

## 24.2 Preview before enabling

The administrator first previews the current configuration and roster. The service identifies active children, their own fee or default fee, the selected parent and existing monthly invoices. It calculates discounted amounts using integer minor units and records a preview with hashes of configuration and roster. The preview expires after ten minutes.

Saving an enabled configuration requires a valid unused preview for that administrator and unchanged relevant data. If a child's fee or roster changed, the old preview no longer authorizes the new charge set. This is a concrete reason for preview logic: it prevents “I reviewed one set of fees but the system generated another” surprises.

## 24.3 Generation and duplicate prevention

The service creates eligible invoices for the billing period and records a run. Existing care-fee invoices for that child/period are skipped. Completed runs and previously issued invoices are not overwritten by a later settings edit. Failed runs retain state and retry timing so a reviewed configuration correction can recover the month without pretending the first attempt succeeded.

Discounts must leave a positive invoice amount. An explanatory reason is required for a recurring discount. For example, 10 percent off a 4,000 ETB base gives 3,600 ETB, but the implementation uses precise minor-unit arithmetic rather than relying on floating-point approximations.

## 24.4 Reminder channels and preferences

The worker can enqueue in-app and email reminders according to configuration, invoice status and timing. Parents have their own reminder/email preferences. They can view reminders and mark them read. History remains accessible under specified conditions even if the daycare no longer has the active feature, because previously generated financial records still matter.

The server starts the automation worker only when its environment enables it. Email additionally requires the email delivery configuration. A setting saved in the database is not evidence that the scheduler is running on a particular deployment. The settings response exposes relevant runtime enabled flags so administrators can distinguish those states.

Sources: backend/src/modules/billing-automation/service.js; routes.js; worker.js; frontend/src/portal/PlusBillingAutomation.web.tsx; frontend/src/screens/finances/BillingReminderPreferences.tsx; backend/server.js.

# 25. Staff scheduling, availability and leave

## 25.1 Templates and dated shifts

A template describes recurring weekday/time rules for caregivers, classrooms and attendance/pickup responsibilities. The administrator selects a Monday start and one to eight weeks. The service expands those rules into dated shifts in Addis Ababa time. Overnight shifts are handled by placing the end on the next day when appropriate, with a maximum duration of 16 hours.

The published result is not just a colorful calendar. It creates front_desk_assignments that the attendance/pickup authorization logic uses. This is why a schedule edit has security implications: it can change who is allowed to release a child at a given time.

## 25.2 Preview, conflicts and publishing

The preview checks active caregivers, valid groups, template overlap, existing active duties, approved leave and shifts in the past. It returns proposed shifts, conflicts and a preview token based on the relevant current state. Publication requires explicit confirmation, that token and a request key.

The server locks the necessary records, recomputes the plan and rejects stale previews. Duplicate publications or retries return an existing result where appropriate. It writes dated assignments, audit evidence and staff notifications. Availability records are stored and shown, but the inspected plan conflict function specifically checks overlapping duties and leave; do not claim it automatically optimizes every preference.

## 25.3 Availability

A caregiver can save their own weekday availability; an administrator can manage permitted staff availability. The time range must end later on the same day. This records planning information. Availability is not itself a front-desk duty and does not independently authorize attendance or pickup.

## 25.4 Leave requests and review

A caregiver requests future leave for their own account, with start, end and reason. The service bounds duration and rejects overlapping pending/approved requests. The administrator reviews a current version. Approval refuses to proceed while active overlapping duties remain unresolved; the system does not silently remove care permissions without an explicit substitute or resolution.

The decision records reviewer, reason and time and notifies the staff member. Rejected leave does not become an active absence in the scheduling permission system. Pending leave is not equivalent to approved leave.

## 25.5 Substitution

An administrator can substitute another active caregiver for an unfinished duty. The service checks the replacement, overlaps, leave and the remaining time window, locks records in a consistent order and records the reason and notification. Substitution is a controlled change of duty, not permission to rewrite past attendance actions.

Sources: backend/src/modules/staff-scheduling/staff-scheduling.service.js; staff-scheduling.routes.js; frontend/src/portal/PlusStaffScheduling.web.tsx; StaffWeekCalendar.web.tsx; backend/src/modules/portal/portal.service.js.

# 26. Dashboards, analytics, search and exports

## 26.1 Operational dashboard

The ordinary dashboard summarizes the information needed for daily work, such as children, attendance, reports and pending items. The portal snapshot also supplies related lists and duty context. A caregiver's view is narrower than the administrator's. Parent home data is tied to linked children and the selected child, not to the whole center's private activity.

The frontend chart models translate returned data into visual series and labels. A chart cannot create missing history. If the database has no recorded attendance for a day, a responsible explanation must distinguish “unmarked” from “absent.” A report count also depends on the session/date definition discussed earlier.

## 26.2 Plus management analytics

The Plus analytics service produces current-period and equal-length previous-period comparisons. It supports a date range, attendance grouping and an optional classroom filter. The service verifies the current administrator and package feature and uses a repeatable-read transaction so the component queries observe a consistent database view during report generation.

The report includes attendance, care-fee billing/collections, shop collections, occupancy observations, best sellers, low stock and stock movements. It distinguishes invoice issue dates from payment collection dates. Outstanding balances are current balances for the selected invoice cohort, rather than an invented historical balance at every past date.

## 26.3 Exact meanings behind the charts

Attendance percentages count recorded present/absent child-days; unmarked days are not inferred absent. Weeks run Monday–Sunday in the relevant local calendar. Classroom filtering uses current child assignments, so moving a child affects how a classroom-filtered historical view is grouped. Shop totals and occupancy remain daycare-wide where stated by the service.

Occupancy history starts at the first recorded observation. The system does not reconstruct unrecorded earlier enrollment. Shop collections exclude demo payments. Net collections subtract recorded cash returns dated by their attested return time. Fully refunded orders are excluded from best sellers. Low stock uses an available product stock quantity of five or fewer. Some detail lists are capped and include truncation flags.

## 26.4 CSV export

CSV means Comma-Separated Values, a text format spreadsheets can open. The analytics export includes report values and context. The exporter quotes cells and handles text that could otherwise be interpreted as a spreadsheet formula. The download is marked no-store to reduce inappropriate caching of sensitive reporting data.

An exported report is a snapshot at generation time. It does not automatically update when another invoice is paid. The exported filename includes the date range to make its scope clearer.

## 26.5 Search

The search service requires at least two characters and returns grouped matches for children, users, products, events and announcements. Each query applies its role and tenant policy; parents see linked children, caregivers see assigned children and shop results depend on access. Results are bounded rather than an unlimited dump of the database.

Search is a convenience across selected entities, not a universal search of every table. A zero result can mean no match, no permission or a feature not included. Announcements must still satisfy expiry/audience conditions, and cancelled events are excluded from normal search results.

## 26.6 Daycare data export

The subscription export-data operation is a daycare-administrator function. It returns selected center information, staff, children with contacts/care instructions, guardians and invoice/payment data. It is not a complete PostgreSQL backup: it does not include every message, report, policy, index or system table.

Some optional export queries catch errors and return empty collections for compatibility. Therefore an empty financial or care collection in this export should not automatically be interpreted as proof that no such data exists. A restore-ready backup and a user-oriented data export have different purposes.

Sources: backend/src/modules/dashboard; backend/src/modules/analytics/plus-analytics.service.js; backend/src/modules/search; backend/src/modules/saas/saas.service.js; frontend/src/portal/PlusAnalytics.web.tsx; PortalCharts.web.tsx; portalChartsModel.ts.

# 27. Notifications: inbox, push and preferences

## 27.1 The in-app inbox

The notification service aggregates unread messages, eligible announcements and alerts, role-specific health follow-up, parent pickup notices, billing items and administrator subscription warnings. It applies the same relevant visibility rules as the underlying feature. A badge is a computed count, not a separate permission to retrieve hidden records.

Read-state preferences include alert, announcement and pickup IDs. Before saving a read marker, the server checks that the item is available to that user. Lists are bounded so stored read-ID arrays do not grow indefinitely. Parent pickup notices can remain visible in the inbox even without successful device push.

## 27.2 Registering a device

A mobile device provides an Expo push token through the authenticated devices endpoint. The backend associates it with the user, daycare and session state/expiry. Unregistering deactivates the appropriate device relationship. A device token is an address for push delivery, not a login credential granting access to the daycare API.

On delivery, the worker checks that the account, daycare, device and authentication state are still valid. A phone previously used by a parent should not continue receiving that parent's notices after its session becomes invalid. Native permission decisions and operating-system notification settings also affect whether the person sees alerts.

## 27.3 How a saved event becomes a push

Database migrations define notification-related triggers and outbox/delivery records for messages and activity categories. A trigger is database code that runs when a specified data change occurs. It can queue delivery work alongside a saved event. The push worker later claims pending work, checks preferences and eligibility, sends to Expo and records the result.

The worker handles provider tickets and receipt checks. A provider receipt describes delivery processing status; it is not a read receipt from the parent. Invalid device registrations are disabled. Temporary errors are retried within bounded attempts and leases. Stale receipts and exhausted retries become failures rather than endlessly pending work.

## 27.4 Preferences and notification copy

Preferences include activity, messages, announcements, billing and email, with additional event-reminder/read markers. The worker chooses the relevant preference and localized text. Notification payloads use concise event information; the app opens the authorized feature to retrieve the full record. Sensitive content should not be assumed to be embedded in every lock-screen message.

The frontend profile and notification screens let users review these choices. Turning a notification category off changes delivery preferences; it does not delete the underlying report, message or invoice. A parent can still retrieve allowed records directly.

## 27.5 Subscription notices

The feature policy can produce an expiring-in-three-days warning or an overdue alert from the subscription end date. Separate reminder work can send subscription messages if enabled and configured. The source supports these states; actual delivery timing on a deployment depends on the worker running and the chosen channel being available.

Sources: backend/src/modules/notifications; backend/src/db/migrations/057_push_notifications.js; 058_push_activity.js; 073_billing_push_and_due_notifications.js; 075_comprehensive_push_notifications.js; 079_subscription_alert_kinds.js; frontend/src/screens/profile/AccountScreens.tsx.

# 28. Background workers and realtime refresh

## 28.1 Why work continues after Save

Some tasks do not need to finish before the user receives the saved result. Email delivery, provider receipt checking and scheduled subscription activation can happen later. A worker reads persisted work and processes it. This design improves responsiveness and makes temporary external outages manageable, provided the queue and retry state are correct.

An event loop is Node.js's mechanism for processing asynchronous work. Heavy image/OCR computation is moved to a worker thread to avoid monopolizing that loop. A repeating worker timer and a separate operating-system process are not necessarily the same thing: most recurring jobs here run from the backend process with coordination.

## 28.2 Current startup schedules

| Work | Source interval | Important condition |
| --- | --- | --- |
| Transactional email | 5 seconds | Started only when the email transport exists |
| Push delivery/receipts | 10 seconds | Valid queued work, devices and provider access still required |
| Scheduled subscription changes | 60 seconds | Change must be eligible and due |
| Billing automation | 15 minutes | Worker enabled through environment and tenant settings |
| Due-bill checks | 15 minutes | Service decides which bills need notification |
| Subscription reminder emails | 15 minutes | Explicitly enabled and SMTP configuration available |

These timers are polling intervals, not a guarantee of delivery within that number of seconds. Provider delays, retries, work limits and process downtime affect completion. Several workers run once at startup before their repeated timer begins.

## 28.3 Coordination and duplicate work

runCoordinatedJob uses database coordination for named worker jobs. Workers also maintain their own busy flags, row states and leases where relevant. SKIP LOCKED lets a worker claim available rows without waiting on another worker's claimed row. Unique keys and idempotent transitions prevent a retry from generating a second invoice or applying a payment twice.

Production normally acquires a single-instance database lease before activating the app. The explicit multi-instance flag changes that path, but its existence is not proof that every process-local limit, broadcast and operational concern is solved across many replicas. The documented deployment uses one replica.

## 28.4 Transactional email outbox

An outbox is a table of messages waiting to be sent. The email code queues the recipient, message type and protected payload as part of the relevant operation. The worker validates eligibility, claims work, decrypts the necessary content and uses SMTP to send it. It records state and retry information instead of treating a failed SMTP attempt as an erased application action.

SMTP means Simple Mail Transfer Protocol. It is the delivery connection to an email service. Missing transport configuration means code delivery/recovery cannot complete through email. Temporary send failures and expired authentication challenges require different treatment; sending an expired reset code later would not make it usable.

## 28.5 Realtime is a refresh aid

WebSockets keep an open connection so the server can notify a client without waiting for another manual refresh. The hub accepts authentication messages, checks session validity and scopes delivery to the correct daycare and recipients. Resource.changed events are coarse hints such as “reports changed,” intentionally without private record content.

PostgreSQL LISTEN/NOTIFY relays small event messages between processes when configured. It is not a durable history of every event. The frontend reloads server state after reconnecting or when returning to the foreground, because the database is the authoritative history. A brief socket disconnect therefore should not require inventing or losing the underlying records.

{{diagram:background}}

## 28.6 Graceful shutdown

On termination signals, the backend stops timers, closes realtime connections, stops accepting HTTP traffic, closes database pools and releases its instance lease. A graceful shutdown gives in-flight work a controlled end. Unfinished durable work still needs lease expiry/retry recovery; clearing a JavaScript timer does not by itself reconcile a partially completed payment or email.

Sources: backend/server.js; backend/src/config/single-instance.js; backend/src/modules/email; backend/src/modules/notifications/push-worker.js; backend/src/modules/realtime; frontend/src/hooks/useRemoteResource.ts.

# 29. Platform governance, support and lifecycle

## 29.1 Managing daycares

The operator can list and inspect applications and centers, approve or reject the appropriate lifecycle stage, suspend an active center or reactivate it under the service rules. Suspension blocks normal account use for that daycare. It is different from subscription expiry, which has explicit care-operation exceptions.

The platform statistics and health endpoints provide governance information. The account directory is scoped to administrative accounts rather than a general directory of every parent and caregiver. Platform audit and subscription events support explanations of who changed operational access or commercial terms.

## 29.2 Platform revenue

Revenue views inspect subscription/payment records and related status rather than adding every daycare invoice to platform revenue. A pending intent is not the same as received/verified money. A verified payment awaiting application must remain distinguishable from one already consumed for a subscription. Review and reconciliation states are part of the financial story, not noise to hide from the dashboard.

## 29.3 Support inquiries

Public contact and authenticated help flows can submit support messages. The operator inbox filters by status, category, search and optional daycare context, and permits the supported status/note updates. Support is a separate record family from private parent-caregiver chat. A platform support inquiry does not grant the operator authority to enter the tenant's child workspace.

## 29.4 Platform broadcast

The operator can set a global banner with message, level and active state. In the inspected implementation this is held in an in-process variable. It is therefore not equivalent to a persistent database announcement: a process restart can reset it and separate processes can have different values. This is a useful small limitation to mention if asked how platform-wide notices are stored.

## 29.5 Deleting a daycare

The delete operation requires the current version, exact daycare-name confirmation and a substantive reason. It locks the center and marks it suspended/deleted with a timestamp and reason. Historical records are retained, and the audit states that history is retained. This is soft deletion: account access is blocked without physically erasing all related rows.

Soft deletion is not a complete privacy retention/deletion policy. A future operational policy must specify which records are kept for how long and how approved irreversible erasure would work. The current button's behavior should be described exactly as implemented.

Sources: backend/src/modules/saas/saas.service.js; saas.routes.js; frontend/src/portal/SuperAdmin.web.tsx; SuperAdminRevenue.web.tsx; SuperAdminMessages.web.tsx; frontend/src/screens/profile/HelpSupportScreen.tsx.

# 30. Frontend behavior beyond the main features

## 30.1 Providers and shared state

React context providers make shared information available to screens without passing it through every intermediate component. AuthContext holds account state, ChildContext holds selected children/cart, LanguageContext holds language and PackageFeaturesContext holds effective feature information. Design and motion providers supply shared presentation behavior.

These are frontend state holders, not independent authorities. A context can decide which button to show, but the server still checks the action. Switching accounts must reset identity-dependent state so old child, cart or permission information does not remain visible as if it belonged to the next account.

## 30.2 Loading, errors and stale responses

useRemoteResource tracks loading, refreshing, loaded data and errors for a resource key. A revision counter prevents an earlier request from overwriting a newer screen/context. During a same-resource refresh it can retain already-loaded data while reporting an error. A resource-key change should show the correct empty/loading state rather than display another child's records.

Realtime invalidation, socket reconnection and app foreground events can trigger refresh. This is reconciliation: fetching the current server truth after something may have changed. It is not a guarantee of continuous offline synchronization.

## 30.3 API retries and backend wakeup

The retry/wakeup helpers handle startup-style 503 responses and selected safe retrieval failures. A backend on a hosting service may need time to become ready. Retrying a GET is usually different from retrying a money-changing POST after a network failure. The code avoids blindly repeating unsafe writes where the first result may already have committed.

The host helper resolves the correct API address for web/native development. A phone's localhost is the phone, not the developer's laptop. The mobile LAN-host handling solves that common setup problem. Production mobile builds need the correct absolute HTTPS API URL.

## 30.4 Image processing

The image helper reads selected files, checks supported types and size, decodes them, resizes large dimensions and encodes a bounded output. It preserves an appropriate transparency format and reports failures. Document fields can have separate PDF acceptance; that does not mean every product/photo upload accepts PDFs.

The form tracks processing so Save cannot submit an unfinished image. API validation checks the stored representation. Existing image URLs, data URLs, portraits and registration documents have field-specific rules. It would be inaccurate to say every image uses the same cloud storage pipeline; substantial image data in this project can be stored in PostgreSQL fields.

## 30.5 English and Amharic

The dictionaries define parallel language keys. Helpers translate statuses/errors and format dates/currency. Quicksand and Menbere provide Latin/Ethiopic typography. The language preference can be stored on the account through PATCH /api/auth/language. Backend messages, AI behavior, email and push use localized catalogs where implemented.

Dictionary parity tests prove matching key structure and nonempty entries for the checked catalogs. They do not prove that every sentence is an ideal translation, that every dynamic provider response is correct, or that every screen has passed a native-device accessibility review. The active product languages are English and Amharic; old references to other language support should not be repeated as current coverage.

## 30.6 Profile, security and preferences screens

Parents can review their personal and child profiles, guardian requests, invoices, orders, notifications and security settings. The profile UI includes notification-category preferences and food/diet/AI-context choices. SecurityScreen performs password-change validation and calls the server. Email verification/recovery cards use the appropriate email routes and show their status.

Staff native screens include home, reports, compose/detail and account/workspace views. The screen registered under a navigation name may wrap a shared component; the appendix lists the source locations. A Register navigation entry does not imply public parent self-registration is enabled—the backend explicitly controls provisioning.

## 30.7 Error boundaries and recovery views

SurfaceBoundary catches rendering failures at the surface level, while SurfaceRecovery presents known access/session/subscription/not-found states. This improves recovery from a broken screen without treating an authorization failure as permission. Unsaved-navigation handling can prevent route changes while a form needs attention. Reduced-motion handling changes animation presentation without changing business rules.

Sources: frontend/App.tsx; frontend/src/context; frontend/src/api; frontend/src/hooks; frontend/src/utils; frontend/src/portal/SurfaceBoundary.web.tsx; SurfaceRecovery.web.tsx; imageUpload.ts; frontend/src/i18n; frontend/src/navigation.

# 31. Security, integrity and failure handling

## 31.1 A request must earn permission

The security model combines token verification, active-account checks, role checks, tenant context, record ownership, assignment checks and current-state checks. The browser must not decide those facts by itself. A parent sending admin fields or a foreign child ID should encounter backend validation/authorization rather than a successful save.

RLS means Row-Level Security: database rules restrict rows according to context. It provides a tenant boundary under the configured runtime roles. It does not replace parent-child authorization or make a privileged control connection harmless. Explain restricted runtime queries and governed control queries as different trust boundaries.

## 31.2 Passwords, hashing and encryption

A hash is a one-way derived value used for comparisons; it is not ordinary reversible storage. Passwords use bcrypt. Some workflows hash tokens, content or state to detect a match/change. Encryption is reversible with a key and is used where a background process must later recover protected content, such as an email payload. Encoding, including base64, is merely a representation and is not encryption.

A secret belongs in private runtime configuration, not in the report, screenshots or source appendix. This book lists relevant variable names only. It also avoids copying test/demo credential values even when a test fixture contains them.

## 31.3 Rate limits and input bounds

The backend applies a general API rate limiter and stricter/auth-specific limits. Scanner lookups, public registration/status and receipt verification also have bounded request controls. Rate limiting reduces repeated abuse or accidental overload, but process-local limits are not automatically shared across replicas.

Validators check required fields, lengths, allowed enum values, IDs, dates, images and monetary values. Validation rejects malformed input; authorization rejects forbidden operations; a state conflict rejects an otherwise valid request that no longer fits current records. These are different failure categories.

## 31.4 Error vocabulary

| Code | Plain meaning | Typical action |
| --- | --- | --- |
| 400 | The request is not understandable for this operation | Correct the request |
| 401 | Authentication is missing, invalid or expired | Sign in or renew the session |
| 403 | The account is known but this action is not permitted | Review role, scope, daycare or feature access |
| 404 | The requested item is unavailable in this view | Check the record and permitted context |
| 409 | The state changed or the transition conflicts | Reload and review before retrying |
| 422 | Submitted values fail validation | Correct the highlighted fields |
| 428 | A required safer/versioned operation is needed | Use the current API workflow |
| 429 | Too many requests | Wait for the allowed retry window |
| 503 | A service/capability is temporarily or deliberately unavailable | Check readiness/configuration or use the documented fallback |

## 31.5 Audit evidence

An audit record identifies an actor, action, target, time and selected metadata. It helps explain changes such as guardian review, pickup, invoice/payment decisions, subscription actions and settings edits. Audit content should distinguish a machine observation from a staff claim. “Staff confirmed identity” is not “the server independently authenticated a fingerprint.”

The code uses audit helpers and, in critical workflows, writes audit data in the same transaction. Not every module performs identical atomic audit behavior. Audit visibility is tenant/platform scoped. Retained audit records support accountability but do not magically prove that a real-world action happened exactly as described.

## 31.6 Known limits to state clearly

The scanner trust boundary, unavailable direct gateway, preview authentication activation, browser token storage, process-local broadcast state, optional delivery configuration and incomplete real-user/physical-device evidence remain important limits. The correct response is to describe what is implemented and how failure is handled. Avoid claiming absolute security, complete offline operation, guaranteed notification delivery or clinical AI accuracy.

Sources: backend/src/middleware; backend/src/db/runtime-policy.js; backend/src/utils/auditedWrite.js; backend/src/modules/audit; backend/src/modules/auth/legacy-security.js; backend/src/modules/email; reviews/PICKUP_WORKFLOW.md.

# 32. Startup, deployment, backups and maintenance

## 32.1 Development setup

Development requires the frontend dependencies, backend dependencies, a PostgreSQL database and appropriate private configuration. Migrations establish the schema. Runtime-role setup prepares the restricted tenant/control database accounts. The backend listens on the configured port; the Expo development server serves the frontend/native development bundle.

Demo seeds are development data, not required production accounts. A seed script can create convenient examples; it does not prove that the platform has real customer use. Do not confuse successful TypeScript compilation with a running database or a successful API call.

## 32.2 Production build

The repository's Docker deployment builds an Expo web export and serves it with Express in one container, with PostgreSQL separate. A container is a packaged application environment. The startup wrapper selects the production startup path, which handles migrations/provisioning according to its configuration before launching the HTTP process under restricted runtime credentials.

The hosting configuration defines the public origin, database connection, secret variables and optional external-service credentials. A domain appearing in source is not proof of today's availability. This documentation task did not contact the live deployment or verify its current release.

## 32.3 Readiness and database retry

The backend retries selected transient database startup errors before failing. Once runtime verification passes, it starts listening and acquires the required production instance lease. Readiness is set only after activation. Requests arriving while standby/not-ready receive 503 and Retry-After rather than using an unverified database state.

Liveness answers “Is the process responding?” Readiness answers “Should this instance receive normal application traffic?” Those two checks help a hosting system distinguish a dead process from one that is starting or waiting for the active instance to stop.

## 32.4 Backup and restore

A backup is a copy suitable for recovery; restore is the act of reconstructing data from that copy. The project contains a backup verification script that locates PostgreSQL tools, takes a dump and restores/checks a separate test database according to its implementation. This is different from the selected daycare export described in chapter 26.

The existence of the script is not proof of a scheduled operational backup, off-site retention or a recent successful production restore. A defense should show an actual dated test artifact if claiming recovery was demonstrated. The source database and generated restore target must be understood before executing administrative scripts.

## 32.5 Logs and maintenance

The backend uses request/application logging and stores workflow-specific evidence in database tables. Logs help diagnose startup, worker and provider failures. They should not contain passwords, reset codes or API secrets. Source fixes and old reviews can differ; the current email-code source should be inspected rather than repeating an already-corrected historical finding as an active defect.

Deployment maintenance includes applying the intended migrations, monitoring worker failures, reconciling uncertain payments, updating device registrations and reviewing storage growth. Base64 image data in PostgreSQL persists across a container restart but uses database space. A local APK not included in the deployed image requires a separately configured download location.

Sources: Dockerfile; ETHIODEPLOY.md; backend/scripts/start.cjs; start-production.cjs; setup-runtime-roles.cjs; verify-backup.cjs; backend/server.js; backend/src/config.

# 33. Testing, evidence and what a test result means

## 33.1 Different test layers

A unit test checks a small function or behavior with controlled inputs. An integration test checks cooperating components, such as a service saving and reading a real test database. A browser test exercises UI actions. A hardware test uses the actual sensor. A user-acceptance evaluation asks intended users to perform tasks and records their outcomes.

These layers answer different questions. A mocked serial stream can prove the parser rejects NO_MATCH, but it cannot measure an R307S sensor's false-match rate. A database receipt test can prove duplicate references are rejected, but it cannot prove a live bank/provider is reachable today. A translation-key test can prove matching dictionaries, but it cannot prove every translation is natural.

## 33.2 Tests present in this project

Backend test files cover authentication/security, tenant isolation, child safety, attendance/pickup, reports, health, communication, payments and receipts, subscription state, Plus features, email/push, realtime behavior, deployment and backup-related operations. Frontend tests cover auth/session behavior, serial handling, fingerprint presentation, language completeness, image processing and payment-session eligibility.

The appendix lists detected test declarations and source locations. Those declarations are not a fresh execution count: some tests create nested cases dynamically and file inventories can include supporting scripts. The observed frontend execution in the preceding assessment was 34 passing tests and a successful TypeScript check.

## 33.3 Meaningful negative cases

Negative tests ask whether a forbidden or invalid operation is rejected. Examples are a parent opening another family's report, a caregiver outside assignment attempting pickup, a duplicate checkout, stale photo confirmation, a reused receipt reference, a second invoice for the same period, a mismatched payment amount or a stale schedule preview.

Positive tests are also necessary: the rightful parent should receive the report, the authorized staff member should complete a valid release, and a valid payment should apply once. Passing only rejection tests does not establish that the successful workflow works.

## 33.4 Reproducible defense evidence

For each important requirement, record the source snapshot, test command, test name, result, timestamp and saved output. For a manual demonstration, record the steps, expected behavior, observed behavior and environment. Clearly label simulated external services. A table with every row marked Pass is not persuasive if its referenced test checks a different behavior.

The existing corrected report explicitly leaves user acceptance unverified. Do not invent participant counts, dates, feedback or outcomes. If the team performs a real evaluation later, preserve the actual tasks, roles, observations and resulting changes and update the submission evidence.

Sources: backend/scripts/*.test.cjs; frontend/scripts/*.test.cjs; reviews/verification; reviews/Ankelba_Documentation_Examiner_Review_2026-12-01.md; reviews/Ankelba_Documentation_CORRECTED_REVIEW.docx.

# 34. Important algorithms, explained with examples

## 34.1 The request decision sequence

Start with a request. Validate its format. Identify the current account. Check role and daycare. Load the target under the correct tenant context. Check the relationship and current state. Lock or compare versions when concurrent changes matter. Save related changes in the appropriate transaction. Return the result and trigger later refresh/delivery. This is the repeated structure behind many features, although each service has its own exact ordering.

Example: a parent cannot pay an invoice by supplying a child_id and amount alone. The service loads the owned target, derives the actual balance and creates a bound request. The number typed by a caller is not accepted as evidence that the debt exists.

## 34.2 Duplicate-request detection

The client sends a request key. The server derives a hash from the meaningful request content. Under a logical/database lock, it looks for an existing operation with the key. If none exists, it performs the operation. If an equivalent operation exists, it returns the original result. If the same key has different content, it rejects the conflict.

This appears in orders, guardian requests, announcements, schedule publication and financial workflows. Think of it as a receipt number for the request itself. It is useful when a user retries because the response was lost, but it is only reliable if the client reuses the same key for the same logical action.

## 34.3 Money in minor units

Floating-point numbers can produce small rounding surprises. Several financial services parse decimal money into integer minor units, such as 100.50 ETB becoming 10,050 cents. They compare or calculate using integers and format the result back into a decimal string. This helps exact-amount comparison and discounts behave predictably.

Not every arithmetic line in the repository uses the identical helper, so do not claim a universal money library exists. Explain the precise helpers in the billing, receipt and analytics services. Their purpose is to avoid accepting a mismatched transfer or generating an imprecise charge.

## 34.4 State transitions

A state transition changes a record only from an allowed old state to an allowed new state. An approved guardian can be revoked; a pending guardian can be approved or rejected. A placed order can be confirmed; a collected order cannot simply be moved back to placed. A verified receipt can need reconciliation before application.

These rules prevent impossible histories. A dropdown alone cannot enforce them because the form might be stale or bypassed. The server reads the actual current state inside the relevant operation and rejects a transition that no longer applies.

## 34.5 Schedule overlap

Two time ranges overlap when the first starts before the second ends and the first ends after the second starts. This detects conflicts without treating a shift ending exactly when another begins as an overlap. The scheduling service uses this idea for generated shifts, existing duties and approved leave.

It then hashes the preview inputs and relevant current records. Publishing recomputes the plan. If another duty appeared in the meantime, the earlier preview token no longer proves the proposed plan was reviewed in its current form.

## 34.6 Receipt evidence matching

Normalize the provider's reference and supported date/account representations. Compare the evidence to the frozen expected transaction. Reject incomplete, wrong-receiver, wrong-amount, wrong-currency or out-of-window proof according to the policy. Claim the canonical reference so the same transfer cannot be counted again. Apply the payment only if the target still matches.

An OCR result is an input to this process, not the final yes/no decision. Human review is a separate attested evidence path and must retain who reviewed, what was checked and why.

## 34.7 Circuit breaking for AI

A circuit breaker temporarily stops repeated calls to a failing dependency. The AI wrapper tracks failures and rate-limit/backoff conditions, caps in-flight requests and uses deadlines. While calls are blocked or unavailable, the service can return prepared guidance. It does not keep hammering a rejected key for every parent's question.

The failure state is shared within that provider instance; answers are not shared across families. A fallback response is marked as fallback, so a demonstration can explain why an answer appeared even when the model was unavailable.

# 35. Glossary for a first-time technical reader

| Term | Definition and Ankelba example |
| --- | --- |
| Account | A user's identity and stored permissions/profile in the application. A parent can have separate daycare accounts. |
| Actor | The person/account performing an operation, such as the administrator approving a guardian. |
| API | The agreed request interface between programs. The app calls the backend API. |
| API endpoint | A method/address combination for an operation, such as POST /api/reports. |
| Audit trail | Recorded evidence of who changed what, when and with what relevant metadata. |
| Authentication | Establishing identity through valid credentials/session. |
| Authorization | Deciding whether that identity may perform this action on this record. |
| Backend | Server-side code that checks rules, stores records and coordinates services. |
| Background worker | Code that processes queued/scheduled work outside the immediate screen action. |
| Bcrypt | A password-hashing algorithm used to compare passwords without storing ordinary plaintext passwords. |
| Cache | A temporary saved copy used for convenience or performance; it may become stale. |
| Callback/webhook | A request from another service notifying the application of an event. The current direct payment webhook is unavailable. |
| Client | The app/browser asking the server for a service. |
| Commit | Make a database transaction's changes permanent. |
| Concurrency | More than one operation happening during overlapping time. |
| Constraint | A database rule, such as a unique child/date/session report. |
| Context | Information carried with a request or screen, such as the verified daycare. |
| Controller | A backend layer that translates HTTP input/output around service calls. |
| Cookie | Browser-managed information sent with requests under cookie rules. |
| CORS | Browser rules and server headers controlling cross-origin API access; not a replacement for login. |
| CRUD | Create, Read, Update and Delete; the basic record operations. |
| CSV | A text table format used for spreadsheet export. |
| Database | Organized persistent storage; PostgreSQL is the project's database system. |
| Deadlock | Operations waiting on each other's locks so none can proceed; consistent lock ordering helps reduce it. |
| Deployment | Installing/running the built application in its intended hosting environment. |
| Environment variable | Runtime configuration supplied outside ordinary source code, such as a database connection or feature flag. |
| Enum | A fixed set of allowed values, such as midday/end_of_day. |
| Error boundary | A frontend component that catches rendering failures and shows recovery UI. |
| Expo | The React Native tooling/platform used for this application's mobile/web development. |
| Express | The Node.js web framework routing backend HTTP requests. |
| Feature flag | A configuration condition enabling/selecting behavior, such as a development-only auth preview. |
| Foreign key | A database relationship connecting one record to another. |
| Frontend | Screens and interaction code used by the parent, caregiver or administrator. |
| Hash | A derived one-way value used for comparison, change detection or credential protection. |
| HTTP | The request/response protocol used by the API. |
| Idempotency | Repeating the same logical request does not create another effect. |
| Index | A database structure that helps find rows efficiently. |
| Integration | Connection to an external system, such as email delivery or receipt verification. |
| JSON | Structured text carrying fields and lists between app and server. |
| JWT | A signed token format used by the active session path. |
| Lease | Temporary ownership of a job/operation, allowing recovery after an interrupted worker. |
| Legacy | An older implementation retained for compatibility or transition. |
| Middleware | Code that checks/processes a request before or around its feature handler. |
| Migration | An ordered script changing database structure or rules. |
| Multi-tenancy | Several organizations use the platform with separated data contexts. |
| Node.js | The JavaScript runtime executing the backend. |
| OCR | Reading text from an image; it does not independently prove the image's authenticity. |
| Outbox | Persisted pending delivery work, such as email messages. |
| Payload | The data carried by a request, response or event. |
| Polling | Repeated checks at intervals, such as a worker looking for queued jobs. |
| Primary key | The identifier of a table row. |
| Provisioning | Creating the resources/accounts needed to activate a reviewed daycare. |
| RBAC | Role-Based Access Control; role permissions combined with finer scope checks. |
| React context | A frontend mechanism for sharing state across components. |
| Reconciliation | Resolving mismatched/uncertain state against authoritative records, especially after payment or network interruptions. |
| RLS | Row-Level Security, database rules restricting row access. |
| Rollback | Undo uncommitted transaction changes after a failure. |
| Route | A configured request path or frontend navigation destination. |
| SaaS | Software as a Service: an ongoing hosted application used by customer organizations. |
| Schema | The structure of stored data or a validation definition for allowed input. |
| Session | The continuing authenticated state after login. |
| SMTP | The email delivery protocol used by the configured mail transport. |
| Snapshot | Data captured/prepared for a particular moment or view. |
| Soft deletion | Marking a record unavailable/deleted while retaining historical rows. |
| SQL | The language used to query and modify relational database data. |
| State machine | Defined states and allowed transitions for a workflow. |
| Tenant | One daycare organization using the shared platform. |
| Transaction | A group of database changes committed or rolled back together. |
| Trigger | Database code automatically run by a specified record change. |
| TypeScript | JavaScript with static types checked during development. |
| Validation | Checking that input has acceptable shape, values and required fields. |
| Version | A number/hash identifying the record state a user last loaded. |
| WebSocket | A persistent connection for live events such as chat and refresh hints. |
| Web Serial | Browser access to a permitted serial device such as the Arduino connection. |
| Workspace | The current account/daycare context and its permitted application surface. |

# 36. Preparing your defense presentation

## 36.1 Your core explanation

Practise this opening in your own words: “Ankelba connects daycare staff and parents through structured child records, attendance, reports, communication and controlled pickup. It supports multiple daycare organizations on one platform while keeping their records separated. We built the workflows, interfaces, access checks and record-handling logic, and integrated selected external services. Some integrations and real-world validation remain limited, and we identify those clearly.”

Then explain one complete daily workflow before listing extra modules. Examiners can understand the project faster when they first see how a child moves from registration to arrival, reporting and pickup. The additional store, billing, AI and platform modules should connect to specific objectives rather than appear as an unrelated feature collection.

## 36.2 Suggested presentation sequence

| Segment | What to show | What to explain |
| --- | --- | --- |
| Problem and users | One daycare communication/record problem | Why structured shared information is useful; actual evidence collected |
| System overview | Architecture and four roles | Frontend, backend, database and tenant boundaries |
| Setup | Administrator registers a family | Relationships, permitted fields and atomic save |
| Daily operation | Caregiver arrival and daily report | Assignment, attendance state and report session rule |
| Parent experience | Linked child's report, message and health/event view | Ownership, readability and notification behavior |
| Pickup | Approved adult, staff identity check and checkout | Current authorization, transaction and scanner trust limitation |
| Financial workflow | Invoice or shop order with receipt/cash status | Owed versus paid, verification, duplicate prevention and reconciliation |
| Platform | Package/access and operator view | Separate tenant operations from platform governance |
| Evidence and limits | Selected meaningful tests and known gaps | What was executed, simulated, inspected or not verified |

Allocate time according to your school's actual presentation limit. A practical rehearsal can use about fifteen minutes, but this is a suggested practice duration, not an official requirement. Each member should own a coherent segment and be able to explain the overall architecture.

## 36.3 How to narrate a demonstration

For registration: “The administrator enters the family details. The frontend checks the form, then sends it to the API. The backend checks the administrator, daycare and selected staff/group. The database transaction saves the related records together. If a required step fails, it rolls back so we do not leave a half-registered child.”

For a report: “The caregiver chooses the child and session. The server checks assignment. It saves the report header, meals and activities together. The parent sees it only through a linked-child relationship. Another report for the same child/date/session is rejected.”

For payment: “The application calculates the current balance and freezes expected receiving details. Receipt text extraction helps locate evidence; verification compares the evidence to the request. The reference cannot be counted twice. If the target changes, we keep a reconciliation state instead of incorrectly declaring the balance paid.”

## 36.4 When you do not know an answer

Explain the part you know and identify the boundary. For example: “The database enforces tenant scope and our service checks parent linkage. I would check the specific policy before claiming this query has an additional exception.” That is stronger than saying “It is completely secure” without understanding the mechanism.

For external components say what the team implemented and what the provider supplies. For unfinished work say “The source contains this path, but we have not demonstrated it on the physical device/live provider.” Do not turn an incomplete capability into a completed one to sound more confident.

## 36.5 A beginner's study order

- First pass: read chapter 0, roles and architecture. Explain frontend/backend/database without notes.
- Second pass: follow one family from registration through pickup. Draw the records and decisions.
- Third pass: study invoices, store orders and the two separate payment domains.
- Fourth pass: study notifications, background workers, concurrency and the security boundaries.
- Fifth pass: rehearse your segment with the actual build and answer the ten questions at the end aloud.

Keep a small list of precise limitations next to your demo plan: scanner evidence, direct gateway availability, provider-dependent delivery, actual test scope and missing user evaluation. Knowing these prevents inconsistent answers between team members.


# Appendix A. Feature coverage and source map

This coverage map accounts for every backend module directory in the inspected snapshot. Chapter numbers point to the plain-English explanations. A module directory can contain active, shared, older or preview code; the mounted routes and environment decide runtime reachability. It is not valid to infer a production feature solely from a filename.



| Module | Chapters | Responsibility |
| --- | --- | --- |
| account-recovery | 5 | Preview/recovery account security and recovery workflow helpers. |
| ai-guide | 17 | Question validation, safety redirection, provider calls, prepared guidance and private chat history. |
| analytics | 26 | Plus management reports, comparisons, stock and occupancy evidence, and CSV output. |
| attendance | 10 | Scoped child attendance history, lists and summary calculations. |
| audit | 31 | Audit writing and role/tenant-scoped retrieval. |
| auth | 5 | Mounted login, JWT state, logout, password changes, language and workspace switching. |
| auth-security | 5, 31 | Shared authentication security primitives and preview-session support. |
| billing-automation | 24, 28 | Reviewed recurring fees, previews, generation runs, reminders and delivery worker. |
| biometric | 11, 12 | Enrollment metadata, slot ownership, candidate lookup, revocation and unavailable standalone verification. |
| children | 8, 9 | Family registration, child/guardian relationships, assignments and atomic care-profile management. |
| communication | 15 | Direct messages, read state, oversight, audiences, announcements, meal plans and alerts. |
| dashboard | 26 | Operational dashboard aggregate queries. |
| daycare-auth | 5 | Restricted development/test authentication preview; not automatically the production login path. |
| daycare-payments | 21 | Parent payment requests, image extraction, evidence verification, review and reconciliation. |
| daycare-users | 7 | Separate daycare-user repository/service/controller implementation associated with the preview architecture. |
| email | 5, 28 | Email challenges, encrypted outbox, portal links, SMTP transport and delivery processing. |
| events | 16 | Calendar events, edits, cancellation and scoped retrieval. |
| finances | 20 | Care-fee invoices, cash receipts, parent bills, overview and due-notice worker. |
| groups | 7 | Classroom/group listing, creation, versioned edits and deletion checks. |
| health | 14 | Health/incident observations, scoped history and parent-notified status. |
| mfa-auth | 5 | OTP/MFA primitives in the alternative authentication design. |
| notifications | 27 | Aggregated inbox, user preferences, push device association and push processing. |
| payments | 19 | Explicitly unavailable direct gateway, conditional development demo and order payment lookup. |
| platform-auth | 5 | Alternative platform authentication/session operations; activation must be checked separately. |
| portal | 7, 10, 11 | Admin/staff snapshots, timed desk duties, attendance, transactional pickup and center settings. |
| realtime | 15, 28 | Authenticated WebSockets, PostgreSQL event bus and coarse resource invalidation. |
| reports | 13 | Daily report headers, meals, activities, photos, history and completion views. |
| saas | 6, 22, 23, 29 | Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support. |
| search | 26 | Bounded cross-entity search with role, tenant and feature filtering. |
| staff-scheduling | 25 | Templates, conflict preview, publication, availability, leave and substitution. |
| store | 18, 19 | Categories, products, stock, orders, cash settlement and recorded refunds. |
| users | 7, 30 | Mounted account directory, creation, edits, status and personal profile. |



## Small and easily missed features

| Capability | Where it is explained |
| --- | --- |
| Multi-daycare parent switch and password confirmation | 2.5, 5.1 |
| Atomic parent care profile and completion | 8.4 |
| Second-parent details versus separate account | 8.2 |
| Pickup contacts versus emergency contacts | 8.3, 9 |
| Registered photo revision at pickup | 11.3 |
| Existing sensor-template recovery and slot cleanup | 12.4–12.5 |
| Meal, activity and sleep photos | 13 |
| Message oversight and typing indicators | 15 |
| Meal-plan announcement versus consumption report | 15.5 |
| Personal event-reminder preference | 16.2 |
| AI session titles, history, consent and deletion | 17 |
| Product categories, availability and picture replacement | 18 |
| Zero-charge products and development demo | 18.5, 19.5 |
| Full cash return and stock disposition | 19.4 |
| Partial invoice settlement and parent receipts | 20 |
| Payment request cancellation and interrupted verification | 21 |
| Scheduled package changes and overdue restart | 22–23 |
| Automation preview expiry and roster hash | 24 |
| Leave approval conflict and substitution | 25 |
| Current-assignment analytics and history limits | 26 |
| Read markers, device expiry and notification preferences | 27 |
| SMTP configuration and worker coordination | 28 |
| Support messages, broadcast persistence and soft deletion | 29 |
| App download routes, image handling and wakeup retries | 3.4, 30, 32 |
| Export versus backup/restore | 26.6, 32.4 |



# Appendix B. API route declaration reference

This is an AST-derived inventory of static HTTP route declarations, not a claim that every declaration is active in every configuration. Paths in module rows are relative to their router mount. Array paths create aliases. Shared middleware and service checks may add authentication, tenant, role, state and feature restrictions not repeated on the route line. Use the feature chapters for those rules. A route whose handler deliberately returns an error is still listed because explaining unavailable/legacy behavior is part of understanding the system.



## Main application mounts

Read each module-local path together with its prefix below. Shared guards run before the feature router; they are listed alongside the mounted routers to make those boundaries visible.

| Prefix | Mounted router or guard | Line |
| --- | --- | --- |
| /api | Shared middleware/guard; inspect app.js at the listed line. | 42 |
| /api | limiter | 177 |
| /api/saas | saasRoutes | 234 |
| /api | saasRoutes | 235 |
| /api/portal, /api/children, /api/parent, /api/attendance, /api/reports, /api/health, /api/communication, /api/announcements, /api/messages, /api/contacts, /api/alerts, /api/ai, /api/biometric, /api/store, /api/events, /api/groups, /api/dashboard, /api/notifications, /api/search, /api/users, /api/audit, /api/finances, /api/plus, /api/billing-automation, /api/staff-scheduling, /api/daycare-payments | Shared middleware/guard; inspect app.js at the listed line. | 237 |
| /api/portal | require('./modules/portal/portal.routes') | 253 |
| /api/auth | authLimiter, authRoutes | 254 |
| /api/email | require('./modules/email/routes') | 255 |
| /api/users | usersRoutes | 256 |
| /api/children | childrenRoutes | 257 |
| /api/parent | parentRoutes | 258 |
| /api/attendance | attendanceRoutes | 259 |
| /api/reports | reportsRoutes | 260 |
| /api/health | healthRoutes | 261 |
| /api/communication | communicationRoutes | 262 |
| /api | communicationRoutes | 263 |
| /api/ai | aiGuideRoutes | 264 |
| /api/biometric | biometricRoutes | 265 |
| /api/store | storeRoutes | 266 |
| /api/payments | Shared middleware/guard; inspect app.js at the listed line. | 269 |
| /api/finances | financesRoutes | 278 |
| /api/daycare-payments | require('./modules/daycare-payments/routes') | 279 |
| /api/plus/analytics | require('./modules/analytics/plus-analytics.routes') | 280 |
| /api/billing-automation | require('./modules/billing-automation/routes') | 281 |
| /api/staff-scheduling | require('./modules/staff-scheduling/staff-scheduling.routes') | 282 |
| /api/events | eventsRoutes | 283 |
| /api/audit | auditRoutes | 284 |
| /api/groups | groupsRoutes | 285 |
| /api/dashboard | dashboardRoutes | 286 |
| /api/notifications | notificationsRoutes | 287 |
| /api/search | searchRoutes | 288 |



The SaaS router is mounted at both /api/saas and /api, and includes subscription payment routes. Communication routes have /api/communication and /api aliases. The daycare-auth/platform-auth preview may be delegated through authentication controllers; inspect the selection logic before treating its declarations as direct public paths. /health and /healthz are liveness aliases; /readyz is readiness.

## backend/src/app.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /readyz | Inline handler; see source line | 41 |
| GET | /health | Inline handler; see source line | 205 |
| GET | /healthz | Inline handler; see source line | 205 |
| GET | / | Inline handler; see source line | 209 |
| GET | /favicon.ico | Inline handler; see source line | 228 |



## backend/src/middleware/frontend.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /app-release.json | Inline handler; see source line | 39 |
| GET | /download/apk | Inline handler; see source line | 56 |
| GET | * | Inline handler; see source line | 84 |



## backend/src/modules/ai-guide/ai-guide.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| POST | /guide | getGuidance; explicit roles: parent | 15 |
| GET | /history | getHistory; explicit roles: parent | 16 |
| GET | /sessions | listSessions; explicit roles: parent | 17 |
| POST | /sessions | createSession; explicit roles: parent | 18 |
| DELETE | /sessions/:id | deleteSession; explicit roles: parent | 19 |



## backend/src/modules/analytics/plus-analytics.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | report | 10 |
| GET | /export.csv | report | 11 |



## backend/src/modules/attendance/attendance.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | listAttendance; explicit roles: admin | 14 |
| GET | /summary | getAttendanceSummary; explicit roles: admin, caregiver, parent | 15 |
| GET | /child/:id | getChildAttendance; explicit roles: admin, caregiver, parent | 16 |
| POST | / | recordAttendance; explicit roles: admin, caregiver | 17 |



## backend/src/modules/audit/audit.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | listAuditLogs; explicit roles: admin | 10 |



## backend/src/modules/auth/auth.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| POST | /login | login | 15 |
| POST | /switch-daycare | switchDaycare | 18 |
| POST | /register | register | 21 |
| POST | /logout | logout | 24 |
| GET | /me | me | 27 |
| POST | /forgot-password | forgotPassword | 30 |
| POST | /reset-password | resetPassword | 33 |
| PATCH | /change-password | changePassword | 36 |
| PATCH | /language | updateLanguage | 39 |



## backend/src/modules/billing-automation/routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /settings | settings; explicit roles: admin | 12 |
| POST | /preview | preview; explicit roles: admin | 17 |
| PUT | /settings | save; explicit roles: admin | 18 |
| GET | /history | Inline handler; see source line; explicit roles: admin | 19 |
| POST | /run | settings, generate, enqueue; explicit roles: admin | 29 |
| GET | /my-reminders | parentReminders; explicit roles: parent | 38 |
| GET | /my-reminders/preferences | parentPreferences; explicit roles: parent | 39 |
| PATCH | /my-reminders/preferences | emailPreference; explicit roles: parent | 40 |
| PATCH | /my-reminders/:id/read | readReminder; explicit roles: parent | 41 |



## backend/src/modules/biometric/biometric.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /slots | getSlots; explicit roles: admin | 15 |
| POST | /identify | identify; explicit roles: admin, caregiver | 16 |
| POST | /device-enroll | enroll; explicit roles: admin | 17 |
| POST | /enroll | enroll; explicit roles: admin | 19 |
| POST | /verify | verify; explicit roles: admin, caregiver | 20 |
| GET | /guardian/:id | getGuardianBiometric; explicit roles: admin | 21 |
| DELETE | /guardian/:id | revokeGuardianBiometric; explicit roles: admin | 22 |
| POST | /guardian/:id/revoke | revokeGuardianBiometric; explicit roles: admin | 23 |



## backend/src/modules/children/children.parent.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /children/:id/care-profile | get | 15 |
| PATCH | /children/:id/care-profile | save | 16 |
| GET | /children | listMyChildren | 19 |
| GET | /children/:id | getMyChild | 22 |
| PUT | /children/:id/profile | Inline handler; see source line | 26 |
| PUT | /children/:id/care | Inline handler; see source line | 27 |
| PUT | /children/:id/emergency-contacts | Inline handler; see source line | 28 |
| PATCH | /profile-complete | Inline handler; see source line | 29 |



## backend/src/modules/children/children.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | listChildren; explicit roles: admin, caregiver | 19 |
| POST | / | createChild; explicit roles: admin | 20 |
| POST | /enroll-family | enrollFamily; explicit roles: admin | 21 |
| POST | /assign-caregiver | assignCaregiver; explicit roles: admin | 22 |
| GET | /:id | getChild; explicit roles: admin, caregiver, parent | 23 |
| PATCH | /:id | updateChild; explicit roles: admin | 24 |
| POST | /:id/guardians | addGuardian; explicit roles: admin | 25 |
| GET | /:id/guardians | getGuardians; explicit roles: admin, parent | 26 |
| DELETE | /:id/guardians/:gid | removeGuardian; explicit roles: admin | 27 |
| GET | /:id/pickup-guardians | Inline handler; see source line; explicit roles: admin,parent | 28 |
| POST | /:id/pickup-guardians | Inline handler; see source line; explicit roles: admin,parent | 29 |
| PATCH | /:id/pickup-guardians/:requestId | Inline handler; see source line; explicit roles: admin | 30 |
| POST | /:id/contacts | addContact; explicit roles: admin | 33 |
| PATCH | /contacts/:cid | updateContact; explicit roles: admin | 34 |
| DELETE | /contacts/:cid | deleteContact; explicit roles: admin | 35 |
| POST | /:id/instructions | addInstruction; explicit roles: admin | 38 |
| PATCH | /instructions/:iid | updateInstruction; explicit roles: admin | 39 |
| DELETE | /instructions/:iid | deleteInstruction; explicit roles: admin | 40 |



## backend/src/modules/communication/communication.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /announcements/meal-plan | listMealPlans | 19 |
| GET | /announcements | listAnnouncements | 20 |
| GET | /announcements/:id | Inline handler; see source line | 21 |
| POST | /announcements | createAnnouncement; explicit roles: admin | 32 |
| GET | /messages/oversight | Inline handler; see source line; explicit roles: admin | 35 |
| GET | /messages | listMessages | 39 |
| POST | /messages | sendMessage | 40 |
| PATCH | /messages/:id/read | markMessageRead | 41 |
| GET | /contacts | listContacts | 42 |
| GET | /alerts | listAlerts | 46 |
| POST | /alerts | createAlert; explicit roles: admin | 47 |



## backend/src/modules/dashboard/dashboard.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | getStats; explicit roles: admin | 12 |



## backend/src/modules/daycare-auth/index.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| POST | /login | Inline handler; see source line | 39 |
| GET | /me | Inline handler; see source line | 40 |
| POST | /logout | Inline handler; see source line | 41 |
| POST | /register | Inline handler; see source line | 42 |
| POST | /mfa/setup | Inline handler; see source line | 54 |
| POST | /mfa/verify | Inline handler; see source line | 55 |
| PATCH | /language | Inline handler; see source line | 57 |
| PATCH | /change-password | Inline handler; see source line | 70 |
| POST | /change-password | Inline handler; see source line | 71 |



## backend/src/modules/daycare-payments/routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /settings | settings; explicit roles: admin | 10 |
| PUT | /settings | saveSettings; explicit roles: admin | 11 |
| GET | /receiving-accounts | receivingAccounts | 12 |
| GET | /requests | list | 13 |
| POST | /requests | create; explicit roles: parent | 14 |
| GET | /requests/:id | get | 15 |
| POST | /requests/:id/cancel | cancel; explicit roles: parent | 16 |
| POST | /requests/:id/verify | verify; explicit roles: parent | 17 |
| POST | /requests/:id/review | review; explicit roles: admin | 18 |
| POST | /requests/:id/resolve | resolve; explicit roles: admin | 19 |



## backend/src/modules/daycare-users/index.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /profile/me | Inline handler; see source line | 21 |
| PATCH | /profile/me | Inline handler; see source line | 22 |
| GET | / | Inline handler; see source line | 23 |
| POST | / | Inline handler; see source line | 24 |
| GET | /:id | Inline handler; see source line | 25 |
| PATCH | /:id | Inline handler; see source line | 26 |
| PATCH | /:id/status | Inline handler; see source line | 27 |



## backend/src/modules/email/routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /status | Inline handler; see source line | 12 |
| POST | /request-code | request | 18 |
| POST | /confirm-code | confirm | 20 |



## backend/src/modules/events/events.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | listEvents | 18 |
| POST | / | createEvent; explicit roles: "admin" | 19 |
| PATCH | /:id | updateEvent; explicit roles: "admin" | 26 |
| DELETE | /:id | cancelEvent; explicit roles: "admin" | 33 |



## backend/src/modules/finances/finances.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /overview | getOverview; explicit roles: admin | 26 |
| GET | /invoices | listInvoices; explicit roles: admin | 34 |
| GET | /invoices/:id | getInvoice; explicit roles: admin | 42 |
| POST | /invoices | createInvoice; explicit roles: admin | 50 |
| POST | /invoices/generate-monthly | generateMonthlyInvoices; explicit roles: admin | 59 |
| POST | /invoices/:id/payments | recordPayment; explicit roles: admin | 68 |
| GET | /parent/my-bills | getParentBills; explicit roles: parent | 77 |



## backend/src/modules/groups/groups.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | listGroups | 12 |
| POST | / | createGroup; explicit roles: admin | 13 |
| PATCH | /:id | updateGroup; explicit roles: admin | 14 |
| DELETE | /:id | deleteGroup; explicit roles: admin | 15 |



## backend/src/modules/health/health.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /child/:id | getChildHealth; explicit roles: admin, caregiver, parent | 14 |
| POST | / | createRecord; explicit roles: admin, caregiver | 15 |
| PATCH | /:id/notify | markNotified; explicit roles: admin, caregiver | 16 |



## backend/src/modules/notifications/notifications.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | getNotifications | 11 |
| GET | /preferences | Inline handler; see source line | 12 |
| PATCH | /preferences | Inline handler; see source line | 13 |
| POST | /devices | Inline handler; see source line | 14 |
| DELETE | /devices | Inline handler; see source line | 15 |



## backend/src/modules/payments/payments.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /capabilities | Inline handler; see source line; explicit roles: parent | 18 |
| POST | /demo | Inline handler; see source line; explicit roles: parent | 19 |
| POST | /initiate | initiatePayment; explicit roles: parent | 23 |
| POST | /webhook | handleWebhook | 25 |
| GET | /order/:id | getPaymentByOrder; explicit roles: admin, parent | 26 |



## backend/src/modules/platform-auth/index.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| POST | /login | login | 42 |
| POST | /mfa/setup | setup | 48 |
| POST | /mfa/verify | verify | 54 |
| GET | /me | Inline handler; see source line | 69 |
| POST | /logout | logout | 71 |
| POST | /register | Inline handler; see source line | 81 |



## backend/src/modules/portal/portal.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /snapshot | Inline handler; see source line; explicit roles: admin | 13 |
| GET | /workspace | Inline handler; see source line; explicit roles: admin,caregiver | 14 |
| POST | /assignments | saveDuty; explicit roles: admin | 15 |
| PATCH | /assignments/:id/revoke | revokeDuty; explicit roles: admin | 16 |
| POST | /attendance | recordAttendance; explicit roles: admin,caregiver | 17 |
| POST | /checkout | checkout; explicit roles: admin,caregiver | 18 |
| PATCH | /settings | updateSettings; explicit roles: admin | 19 |
| POST | /renew-plan | renewPlan; explicit roles: admin | 20 |



## backend/src/modules/reports/reports.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /daily | listReports; explicit roles: admin | 14 |
| GET | /daily/child/:id | getChildReports; explicit roles: admin, caregiver, parent | 15 |
| POST | /daily | createReport; explicit roles: caregiver, admin | 16 |
| GET | /daily/:id | getReport; explicit roles: admin, caregiver, parent | 17 |



## backend/src/modules/saas/saas.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| DELETE | /super-admin/daycares/:id | deleteDaycare | 33 |
| GET | /packages | catalog | 34 |
| GET | /features | Inline handler; see source line; explicit roles: admin, caregiver, parent | 35 |
| POST | /application-status | applicationStatus | 36 |
| GET | /super-admin/packages | catalog | 37 |
| PATCH | /super-admin/packages/:code | updatePackage | 38 |
| GET | /super-admin/daycares/:id/subscription | summary | 39 |
| POST | /super-admin/daycares/:id/subscription | action | 40 |
| GET | /subscription | summary | 41 |
| POST | /subscription/cancel | cancelSubscription | 42 |
| POST | /subscription/resume | resumeSubscription | 43 |
| GET | /subscription/export-data | exportDaycareData | 44 |
| POST | /register-daycare | registerDaycare | 47 |
| POST | /applications | registerDaycare | 47 |
| POST | /support-messages | submitSupportMessage | 48 |
| POST | /contact-admin | submitSupportMessage | 48 |
| GET | /super-admin/applications | listApplications; explicit roles: super_admin | 51 |
| GET | /super-admin/applications/:id | getApplication; explicit roles: super_admin | 58 |
| PATCH | /super-admin/applications/:id/approve | approveApplication; explicit roles: super_admin | 65 |
| PATCH | /super-admin/applications/:id/reject | rejectApplication; explicit roles: super_admin | 72 |
| DELETE | /super-admin/applications/:id | purgeApplication; explicit roles: super_admin | 79 |
| GET | /super-admin/stats | getStats; explicit roles: super_admin | 87 |
| GET | /super-admin/revenue | getRevenue; explicit roles: super_admin | 94 |
| GET | /super-admin/daycares | listDaycares; explicit roles: super_admin | 101 |
| GET | /super-admin/daycares/:id | getDaycare; explicit roles: super_admin | 108 |
| PATCH | /super-admin/daycares/:id/approve | approveDaycare; explicit roles: super_admin | 115 |
| PATCH | /super-admin/daycares/:id/reject | rejectDaycare; explicit roles: super_admin | 122 |
| PATCH | /super-admin/daycares/:id/suspend | suspendDaycare; explicit roles: super_admin | 129 |
| PATCH | /super-admin/daycares/:id/activate | activateDaycare; explicit roles: super_admin | 136 |
| PATCH | /super-admin/daycares/:id/plan | Inline handler; see source line; explicit roles: super_admin | 143 |
| GET | /super-admin/users | listUsers; explicit roles: super_admin | 150 |
| GET | /super-admin/audit-logs | listAuditLogs; explicit roles: super_admin | 157 |
| GET | /super-admin/system-health | getSystemHealth; explicit roles: super_admin | 164 |
| GET | /broadcast | getBroadcast | 171 |
| POST | /super-admin/broadcast | setBroadcast; explicit roles: super_admin | 173 |
| GET | /super-admin/support-messages | listSupportMessages; explicit roles: super_admin | 180 |
| PATCH | /super-admin/support-messages/:id | updateSupportMessage; explicit roles: super_admin | 187 |



## backend/src/modules/saas/subscription-payments.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /payment-settings | publicSettings | 18 |
| POST | /payment-intents | create | 19 |
| POST | /payment-intents/:id/status | status | 20 |
| POST | /payment-intents/:id/cancel | cancel | 21 |
| POST | /payment-intents/:id/verify | verify | 22 |
| POST | /payment-intents/:id/ocr | status | 23 |
| POST | /subscription/payment-intents | createRenewal; explicit roles: admin | 28 |
| POST | /subscription/payment-intents/:id/resume | resumeRenewal; explicit roles: admin | 29 |
| POST | /subscription/payment-intents/:id/apply | status, applyVerifiedRenewal; explicit roles: admin | 31 |
| GET | /super-admin/payment-intents | list; explicit roles: super_admin | 36 |
| GET | /super-admin/subscription-payment-settings | getSettings; explicit roles: super_admin | 37 |
| PATCH | /super-admin/subscription-payment-settings | updateSettings; explicit roles: super_admin | 38 |
| POST | /super-admin/payment-intents/:id/resolve | resolve; explicit roles: super_admin | 40 |
| POST | /super-admin/payment-intents/:id/review | review; explicit roles: super_admin | 42 |
| POST | /super-admin/daycares/:id/renewal-restart | authorizeRenewalRestart; explicit roles: super_admin | 44 |
| POST | /super-admin/payment-intents/:id/apply | Inline handler; see source line; explicit roles: super_admin | 46 |
| POST | /super-admin/payment-intents/:id/recover | recover; explicit roles: super_admin | 55 |



## backend/src/modules/search/search.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | search | 10 |



## backend/src/modules/staff-scheduling/staff-scheduling.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | overview | 11 |
| POST | /templates | createTemplate; explicit roles: admin | 12 |
| PATCH | /templates/:id | setTemplateEnabled; explicit roles: admin | 13 |
| POST | /preview | preview; explicit roles: admin | 14 |
| POST | /publish | publish; explicit roles: admin | 15 |
| PUT | /availability | saveAvailability | 16 |
| POST | /leave | requestLeave | 17 |
| POST | /leave/:id/review | reviewLeave; explicit roles: admin | 18 |
| POST | /assignments/:id/substitute | substitute; explicit roles: admin | 19 |



## backend/src/modules/store/store.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /categories | listCategories | 23 |
| POST | /categories | createCategory; explicit roles: admin | 24 |
| PATCH | /categories/:id | updateCategory; explicit roles: admin | 25 |
| DELETE | /categories/:id | deleteCategory; explicit roles: admin | 26 |
| GET | /products | listProducts | 28 |
| POST | /products | createProduct; explicit roles: admin | 29 |
| PATCH | /products/:id | updateProduct; explicit roles: admin | 30 |
| GET | /orders | listAllOrders; explicit roles: admin | 32 |
| GET | /orders/my | listMyOrders; explicit roles: parent | 33 |
| POST | /orders | placeOrder; explicit roles: parent | 34 |
| PATCH | /orders/:id/status | updateOrderStatus; explicit roles: admin | 35 |
| POST | /orders/:id/refund | Inline handler; see source line; explicit roles: admin | 36 |



## backend/src/modules/users/users.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /profile/me | getMyProfile | 15 |
| PATCH | /profile/me | updateMyProfile | 16 |
| GET | / | listUsers | 20 |
| POST | / | createUser | 21 |
| GET | /:id | getUser | 22 |
| PATCH | /:id | updateUser | 23 |
| PATCH | /:id/status | updateStatus | 24 |



# Appendix C. Database migration and schema declaration map

This appendix lists every migration file and its statically detected table/column declarations. A migration is a change history, not the final schema by itself. Declarations may occur in up or down functions, and raw SQL can create additional objects. Repeated names reflect later alterations. This guide does not infer the applied live database schema from filenames. Inspect the migration bodies or the target database for exact current constraints, indexes, RLS policies and SQL functions.



## 001_lookup_tables.js

Change topic: lookup tables. Source: backend/src/db/migrations/001_lookup_tables.js.

Table declarations: roles (createTable, line 14); product_categories (createTable, line 22); groups (createTable, line 29).

Column/type declarations: id (specificType), name (string), id (increments), description (text).



## 002_core_identity.js

Change topic: core identity. Source: backend/src/db/migrations/002_core_identity.js.

Table declarations: users (createTable, line 14); children (createTable, line 30); emergency_contacts (createTable, line 47); care_instructions (createTable, line 58); guardian_links (createTable, line 70).

Column/type declarations: id (increments), name (string), email (string), password_hash (string), role_id (specificType), status (string), created_at (timestamp), updated_at (timestamp), full_name (string), dob (date), gender (string), photo_url (text), group_id (integer), caregiver_id (integer), enrollment_status (string), child_id (integer), relationship (string), phone (string), category (string), instruction_text (text), user_id (integer), pickup_authorized (boolean), created_by (integer).



## 003_attendance.js

Change topic: attendance. Source: backend/src/db/migrations/003_attendance.js.

Table declarations: attendance (createTable, line 17).

Column/type declarations: id (increments), child_id (integer), recorded_by (integer), event_type (string), event_time (timestamp), notes (text), created_at (timestamp).



## 004_reporting.js

Change topic: reporting. Source: backend/src/db/migrations/004_reporting.js.

Table declarations: daily_reports (createTable, line 15); report_meals (createTable, line 35); report_activities (createTable, line 49); health_records (createTable, line 63).

Column/type declarations: id (increments), child_id (integer), caregiver_id (integer), report_date (date), sleep_duration_min (integer), sleep_notes (text), mood (string), behavior_notes (text), general_observations (text), submitted_at (timestamp), report_id (integer), meal_type (string), description (text), portion (string), activity_type (string), location (string), recorded_by (integer), record_type (string), severity (string), parent_notified (boolean), recorded_at (timestamp).



## 005_communication.js

Change topic: communication. Source: backend/src/db/migrations/005_communication.js.

Table declarations: announcements (createTable, line 14); messages (createTable, line 33); alerts (createTable, line 45).

Column/type declarations: id (increments), author_id (integer), title (string), body (text), announcement_type (string), audience (string), target_group_id (integer), expires_at (timestamp), created_at (timestamp), sender_id (integer), recipient_id (integer), subject (string), read_at (timestamp), urgency (string), recipient_scope (string), target_user_id (integer).



## 006_events.js

Change topic: events. Source: backend/src/db/migrations/006_events.js.

Table declarations: events (createTable, line 11).

Column/type declarations: id (increments), created_by (integer), title (string), event_date (date), event_time (time), description (text), event_type (string), cancelled (boolean), updated_at (timestamp).



## 007_biometric.js

Change topic: biometric. Source: backend/src/db/migrations/007_biometric.js.

Table declarations: biometric_references (createTable, line 16); guardian_verification_events (createTable, line 30).

Column/type declarations: id (increments), guardian_link_id (integer), user_id (integer), reference_data (text), enrolled_by (integer), enrolled_at (timestamp), active (boolean), child_id (integer), guardian_user_id (integer), verified_by (integer), result (string), method (string), verified_at (timestamp).



## 008_ecommerce.js

Change topic: ecommerce. Source: backend/src/db/migrations/008_ecommerce.js.

Table declarations: products (createTable, line 13); orders (createTable, line 30); order_items (createTable, line 48); payments (createTable, line 62).

Column/type declarations: id (increments), name (string), description (text), price (decimal), category_id (integer), stock_qty (integer), available (boolean), created_by (integer), updated_at (timestamp), parent_id (integer), total (decimal), order_status (string), payment_status (string), created_at (timestamp), order_id (integer), product_id (integer), quantity (integer), unit_price (decimal), method (string), gateway_ref (text), status (string), verified_at (timestamp).



## 009_audit.js

Change topic: audit. Source: backend/src/db/migrations/009_audit.js.

Table declarations: audit_logs (createTable, line 16).

Column/type declarations: id (increments), actor_id (integer), action (string), target_table (string), target_id (integer), metadata (jsonb), created_at (timestamp).



## 010_indexes.js

Change topic: indexes. Source: backend/src/db/migrations/010_indexes.js.

SQL function/trigger/policy/index names: idx_users_role_id, idx_users_status, idx_users_role_status, idx_children_group_id, idx_children_caregiver_id, idx_children_enrollment, idx_children_caregiver_enr, idx_gl_user_id, idx_gl_child_id, idx_gl_pickup_auth, idx_ci_child_id, idx_ci_allergy, idx_att_child_id, idx_att_event_time, idx_att_child_date, idx_att_date_type, idx_dr_caregiver_id, idx_dr_report_date, idx_dr_date_caregiver, idx_rm_report_id, idx_rm_meal_type, idx_ra_report_id, idx_ra_type, idx_hr_child_id, idx_hr_recorded_at, idx_hr_child_date, idx_hr_unnotified, idx_msg_recipient, idx_msg_sender, idx_msg_unread, idx_ann_created_at, idx_ann_expires_at, idx_ann_type, idx_ord_parent_id, idx_ord_order_status, idx_ord_created_at, idx_ord_parent_status, idx_oi_order_id, idx_oi_product_id, idx_prod_category, idx_prod_available, idx_evt_date, idx_evt_active_future, idx_aud_actor_id, idx_aud_created_at, idx_aud_target, idx_aud_metadata_gin, idx_gve_child_id, idx_gve_verified_at, idx_gve_child_date.



## 011_password_reset.js

Change topic: password reset. Source: backend/src/db/migrations/011_password_reset.js.

Table declarations: password_reset_tokens (createTable, line 11).

Column/type declarations: id (increments), user_id (integer), token_hash (string), expires_at (timestamp), used (boolean), created_at (timestamp).

SQL function/trigger/policy/index names: idx_prt_user, idx_prt_token.



## 012_front_desk.js

Change topic: front desk. Source: backend/src/db/migrations/012_front_desk.js.

Table declarations: front_desk_assignments (createTable, line 2); guardian_verification_events (alterTable, line 11); guardian_verification_events (alterTable, line 13).

Column/type declarations: id (increments), staff_id (integer), group_id (integer), starts_at (timestamp), ends_at (timestamp), can_attendance (boolean), can_pickup (boolean), status (string), assigned_by (integer), created_at (timestamp), revoked_at (timestamp), attendance_id (integer), manual_reason (text).



## 012a_profile_complete_prerequisite.js

Change topic: profile complete prerequisite. Source: backend/src/db/migrations/012a_profile_complete_prerequisite.js.

Table declarations: users (alterTable, line 19).

Column/type declarations: profile_complete (boolean).



## 013_multi_tenant_saas.js

Change topic: multi tenant saas. Source: backend/src/db/migrations/013_multi_tenant_saas.js.

Table declarations: daycares (createTable, line 21).

Column/type declarations: id (increments), name (string), slug (string), contact_email (string), contact_phone (string), address (text), license_number (string), status (string), subscription_plan (string), trial_ends_at (timestamp), max_children (integer), created_at (timestamp), updated_at (timestamp), daycare_id (integer).



## 014_tenant_account_foundation.js

Change topic: tenant account foundation. Source: backend/src/db/migrations/014_tenant_account_foundation.js.

SQL function/trigger/policy/index names: users_daycare_normalized_email_unique, daycares_login_code_unique.



## 015_authentication_storage.js

Change topic: authentication storage. Source: backend/src/db/migrations/015_authentication_storage.js.

Additional CREATE TABLE names detected in SQL: platform_accounts, mfa_factors, mfa_recovery_codes, auth_sessions, auth_challenges, platform_password_reset_tokens.

SQL function/trigger/policy/index names: platform_accounts_normalized_email_unique, mfa_factors_confirmed_user_unique, mfa_factors_confirmed_platform_unique, mfa_recovery_codes_factor_idx, auth_sessions_user_idx, auth_sessions_platform_idx, auth_sessions_expiry_idx, auth_challenges_user_idx, auth_challenges_platform_idx, auth_challenges_expiry_idx, platform_reset_tokens_account_idx.



## 016_invitation_audit_storage.js

Change topic: invitation audit storage. Source: backend/src/db/migrations/016_invitation_audit_storage.js.

Additional CREATE TABLE names detected in SQL: account_invitations, platform_audit_events.

SQL function/trigger/policy/index names: account_invitations_pending_unique, account_invitations_inviter_idx, account_invitations_platform_inviter_idx, platform_audit_events_tenant_time_idx, platform_audit_events_actor_time_idx, platform_audit_events_action_time_idx.



## 017_authentication_security_workflows.js

Change topic: authentication security workflows. Source: backend/src/db/migrations/017_authentication_security_workflows.js.

Additional CREATE TABLE names detected in SQL: daycare_password_reset_tokens, auth_mail_outbox, auth_attempt_buckets.

SQL function/trigger/policy/index names: daycare_reset_account_idx, auth_mail_created_idx, auth_mail_user_idx, auth_mail_platform_idx, auth_attempt_window_idx.



## 018_profile_security_revisions.js

Change topic: profile security revisions. Source: backend/src/db/migrations/018_profile_security_revisions.js.

SQL function/trigger/policy/index names: refresh_user_security_revision, user_security_revision, refresh_daycare_security_revision, daycare_security_revision.



## 019_tenant_relationship_integrity.js

Change topic: tenant relationship integrity. Source: backend/src/db/migrations/019_tenant_relationship_integrity.js.

SQL function/trigger/policy/index names: ti_.



## 020_tenant_product_categories.js

Change topic: tenant product categories. Source: backend/src/db/migrations/020_tenant_product_categories.js.

SQL function/trigger/policy/index names: categories_global_name, categories_tenant_name, check_product_category_tenant, product_category_tenant, immutable_category_owner, category_owner.



## 021_runtime_rls.js

Change topic: runtime rls. Source: backend/src/db/migrations/021_runtime_rls.js.

SQL function/trigger/policy/index names: tenant_scope, category_read, category_insert, category_update, category_delete, control_identity, control_daycares, control_audit_read, control_audit_insert, platform_child_counts.



## 022_group_lead_caregiver.js

Change topic: group lead caregiver. Source: backend/src/db/migrations/022_group_lead_caregiver.js.

Table declarations: groups (alterTable, line 6); groups (alterTable, line 15).

Column/type declarations: lead_caregiver_id (integer).



## 023_runtime_profile_fields.js

Change topic: runtime profile fields. Source: backend/src/db/migrations/023_runtime_profile_fields.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 024_runtime_privilege_boundaries.js

Change topic: runtime privilege boundaries. Source: backend/src/db/migrations/024_runtime_privilege_boundaries.js.

SQL function/trigger/policy/index names: auth_control, auth_tenant.



## 025_flow_reliability.js

Change topic: flow reliability. Source: backend/src/db/migrations/025_flow_reliability.js.

SQL function/trigger/policy/index names: bump_edit_version, edit_version, order_retry_identity.



## 026_order_edit_versions.js

Change topic: order edit versions. Source: backend/src/db/migrations/026_order_edit_versions.js.

SQL function/trigger/policy/index names: edit_version.



## 027_pickup_guardian_requests.js

Change topic: pickup guardian requests. Source: backend/src/db/migrations/027_pickup_guardian_requests.js.

Table declarations: pickup_guardians (createTable, line 5).

Column/type declarations: id (increments), daycare_id (integer), child_id (integer), requested_by (integer), name (string), relationship (string), phone (string), email (string), status (string), request_key (string), request_hash (string), reviewed_by (integer), review_note (text), reviewed_at (timestamp), created_at (timestamp), version (integer).

SQL function/trigger/policy/index names: pickup_guardian_open_contact, tenant_scope, edit_version.



## 028_demo_payment_methods.js

Change topic: demo payment methods. Source: backend/src/db/migrations/028_demo_payment_methods.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 029_requested_daycare_plan.js

Change topic: requested daycare plan. Source: backend/src/db/migrations/029_requested_daycare_plan.js.

Table declarations: daycares (alterTable, line 4).

Column/type declarations: requested_plan (string).



## 030_announcement_request_keys.js

Change topic: announcement request keys. Source: backend/src/db/migrations/030_announcement_request_keys.js.

Table declarations: announcements (alterTable, line 4).

Column/type declarations: request_key (string), request_hash (string).



## 031_enrollment_quota.js

Change topic: enrollment quota. Source: backend/src/db/migrations/031_enrollment_quota.js.

SQL function/trigger/policy/index names: enforce_active_child_quota, active_child_quota.



## 032_platform_active_child_census.js

Change topic: platform active child census. Source: backend/src/db/migrations/032_platform_active_child_census.js.

SQL function/trigger/policy/index names: platform_child_census.



## 033_child_and_classroom_edit_versions.js

Change topic: child and classroom edit versions. Source: backend/src/db/migrations/033_child_and_classroom_edit_versions.js.

SQL function/trigger/policy/index names: edit_version.



## 034_practical_subscriptions.js

Change topic: practical subscriptions. Source: backend/src/db/migrations/034_practical_subscriptions.js.

Table declarations: subscription_packages (createTable, line 4); daycares (alterTable, line 24); subscription_events (createTable, line 33).

Column/type declarations: code (string), name (string), description (string), max_children (integer), trial_days (integer), monthly_price (decimal), annual_price (decimal), available (boolean), version (integer), updated_at (timestamp), billing_cycle (string), subscription_status (string), subscription_terms (jsonb), subscription_ends_at (timestamp), id (bigIncrements), daycare_id (integer), actor_id (integer), action (string), reason (text), details (jsonb), request_key (string), created_at (timestamp).

SQL function/trigger/policy/index names: edit_version, subscription_control, subscription_tenant.



## 035_tenant_evidence_integrity.js

Change topic: tenant evidence integrity. Source: backend/src/db/migrations/035_tenant_evidence_integrity.js.

SQL function/trigger/policy/index names: ti_, ti_audit_actor, control_audit_read, control_audit_insert.



## 036_daycare_applications_staging.js

Change topic: daycare applications staging. Source: backend/src/db/migrations/036_daycare_applications_staging.js.

Table declarations: daycare_applications (createTable, line 10).

Column/type declarations: id (increments), daycare_name (string), city_subcity (string), contact_email (string), contact_phone (string), license_number (string), admin_name (string), admin_email (string), admin_phone (string), password_hash (string), requested_plan (string), status (string), rejection_reason (text), created_daycare_id (integer), reviewed_by (integer), reviewed_at (timestamp).



## 037_allow_daycare_applications_audit.js

Change topic: allow daycare applications audit. Source: backend/src/db/migrations/037_allow_daycare_applications_audit.js.

SQL function/trigger/policy/index names: public.ti_audit_actor.



## 038_child_care_fees_and_invoices.js

Change topic: child care fees and invoices. Source: backend/src/db/migrations/038_child_care_fees_and_invoices.js.

Table declarations: children (alterTable, line 17); child_invoices (createTable, line 23); child_payments (createTable, line 45); children (alterTable, line 89).

Column/type declarations: monthly_care_fee (decimal), id (increments), daycare_id (integer), child_id (integer), parent_id (integer), invoice_type (string), billing_period (string), title (string), amount (decimal), amount_paid (decimal), due_date (date), status (string), notes (text), invoice_id (integer), payment_method (string), reference_code (string), receipt_number (string), recorded_by (integer), verified_at (timestamp).

SQL function/trigger/policy/index names: tenant_scope, control_scope.



## 039_child_registration_documents.js

Change topic: child registration documents. Source: backend/src/db/migrations/039_child_registration_documents.js.

Table declarations: children (alterTable, line 14); children (alterTable, line 21); children (alterTable, line 28); children (alterTable, line 35).

Column/type declarations: birth_certificate_url (text), agreement_signed (boolean), terms_accepted (boolean).



## 040_remove_trial_and_capacity_limits.js

Change topic: remove trial and capacity limits. Source: backend/src/db/migrations/040_remove_trial_and_capacity_limits.js.

SQL function/trigger/policy/index names: enforce_active_child_quota, active_child_quota.



## 041_daycare_deletion.js

Change topic: daycare deletion. Source: backend/src/db/migrations/041_daycare_deletion.js.

Table declarations: daycares (alterTable, line 5).

Column/type declarations: deleted_at (timestamp), deletion_reason (text).



## 042_private_financial_records.js

Change topic: private financial records. Source: backend/src/db/migrations/042_private_financial_records.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 043_paid_subscriptions.js

Change topic: paid subscriptions. Source: backend/src/db/migrations/043_paid_subscriptions.js.

Table declarations: subscription_packages (alterTable, line 4); daycares (alterTable, line 7); subscription_payment_intents (createTable, line 17).

Column/type declarations: six_month_price (decimal), subscription_started_at (timestamp), id (uuid), secret_hash (text), email (text), terms (jsonb), status (string), amount (decimal), currency (string), recipient (text), provider (string), payment_reference (string), verification (jsonb), review_reason (text), reviewed_by (integer), daycare_id (integer), application_id (integer), expires_at (timestamp), version (integer), created_at (timestamp), updated_at (timestamp).

SQL function/trigger/policy/index names: subscription_payment_reference_unique, payment_intent_control, enforce_active_child_quota, active_child_quota.



## 044_subscription_reminders.js

Change topic: subscription reminders. Source: backend/src/db/migrations/044_subscription_reminders.js.

Table declarations: subscription_reminders (createTable, line 4).

Column/type declarations: id (bigIncrements), daycare_id (integer), user_id (integer), period_end (timestamp), status (string), attempts (integer), next_attempt_at (timestamp), lease_until (timestamp), sent_at (timestamp), last_error (text).

SQL function/trigger/policy/index names: reminder_control.



## 045_subscription_payment_audit.js

Change topic: subscription payment audit. Source: backend/src/db/migrations/045_subscription_payment_audit.js.

SQL function/trigger/policy/index names: public.ti_audit_actor, control_audit_read, control_audit_insert.



## 046_subscription_reconciliation.js

Change topic: subscription reconciliation. Source: backend/src/db/migrations/046_subscription_reconciliation.js.

Table declarations: subscription_payment_settings (createTable, line 3); subscription_payment_resolutions (createTable, line 17).

Column/type declarations: id (integer), institution (string), account_holder (string), account_number (string), version (integer), updated_at (timestamp), id (bigIncrements), intent_id (uuid), outcome (string), reason (text), evidence_reference (string), actor_id (integer), recorded_at (timestamp).

SQL function/trigger/policy/index names: public.ti_audit_actor, control_audit_read, control_audit_insert, payment_settings_control, payment_resolution_control.



## 047_subscription_reference_ledger.js

Change topic: subscription reference ledger. Source: backend/src/db/migrations/047_subscription_reference_ledger.js.

Table declarations: subscription_payment_intents (alterTable, line 4); daycares (alterTable, line 8); subscription_payment_references (createTable, line 11); subscription_payment_attempts (createTable, line 24).

Column/type declarations: created_by (integer), restart_authorization_id (uuid), renewal_restart_authorization (jsonb), id (bigIncrements), provider (string), reference (string), intent_id (uuid), subscription_event_id (bigInteger), source (string), claimed_at (timestamp), outcome (string), created_at (timestamp).

SQL function/trigger/policy/index names: payment_references_control, payment_attempts_control.



## 048_subscription_bank_accounts.js

Change topic: subscription bank accounts. Source: backend/src/db/migrations/048_subscription_bank_accounts.js.

Table declarations: subscription_payment_settings (alterTable, line 6).

Column/type declarations: bank_accounts (jsonb).



## 049_plus_package_features.js

Change topic: plus package features. Source: backend/src/db/migrations/049_plus_package_features.js.

Table declarations: daycares (alterTable, line 3).

Column/type declarations: legacy_shop_access_until (timestamp).



## 050_plus_occupancy_history.js

Change topic: plus occupancy history. Source: backend/src/db/migrations/050_plus_occupancy_history.js.

Table declarations: daycare_occupancy_observations (createTable, line 5).

Column/type declarations: id (bigIncrements), daycare_id (integer), observed_at (timestamp), active_children (integer), capacity (integer), reason (string).

SQL function/trigger/policy/index names: occupancy_tenant_read, public.capture_daycare_occupancy, capture_child_occupancy, capture_capacity_occupancy.



## 051_plus_billing_automation.js

Change topic: plus billing automation. Source: backend/src/db/migrations/051_plus_billing_automation.js.

Additional CREATE TABLE names detected in SQL: billing_automation_settings, billing_automation_previews, billing_automation_runs, billing_automation_reminders.

SQL function/trigger/policy/index names: billing_reminder_delivery, public.billing_automation_tenants, tenant_scope.



## 052_plus_staff_scheduling.js

Change topic: plus staff scheduling. Source: backend/src/db/migrations/052_plus_staff_scheduling.js.

Table declarations: staff_schedule_templates (createTable, line 4); staff_schedule_rules (createTable, line 10); staff_schedule_publications (createTable, line 15); staff_schedule_availability (createTable, line 21); staff_leave_requests (createTable, line 26); front_desk_assignments (alterTable, line 33).

Column/type declarations: id (bigIncrements), daycare_id (integer), name (string), enabled (boolean), version (integer), created_by (integer), created_at (timestamp), template_id (bigInteger), staff_id (integer), group_id (integer), weekday (smallint), start_time (string), end_time (string), can_attendance (boolean), can_pickup (boolean), template_version (integer), week_start (date), weeks (smallint), request_key (string), request_hash (string), published_by (integer), available (boolean), updated_at (timestamp), requested_by (integer), starts_at (timestamp), ends_at (timestamp), reason (string), status (string), reviewed_by (integer), review_reason (string), reviewed_at (timestamp), staff_schedule_publication_id (bigInteger).

SQL function/trigger/policy/index names: tenant_scope.



## 053_plus_stock_movements.js

Change topic: plus stock movements. Source: backend/src/db/migrations/053_plus_stock_movements.js.

Additional CREATE TABLE names detected in SQL: shop_stock_movements.

SQL function/trigger/policy/index names: shop_stock_history, shop_stock_tenant_read, public.capture_shop_stock, capture_product_stock.



## 054_scheduled_subscription_changes.js

Change topic: scheduled subscription changes. Source: backend/src/db/migrations/054_scheduled_subscription_changes.js.

Additional CREATE TABLE names detected in SQL: subscription_package_changes.

SQL function/trigger/policy/index names: subscription_one_open_change, subscription_due_changes, public.protect_scheduled_subscription_terms, protect_scheduled_terms, edit_version, subscription_change_control, subscription_change_tenant.



## 055_shop_cash_refunds.js

Change topic: shop cash refunds. Source: backend/src/db/migrations/055_shop_cash_refunds.js.

Additional CREATE TABLE names detected in SQL: shop_order_refunds.

SQL function/trigger/policy/index names: shop_refund_evidence_unique, shop_refund_history, refund_tenant_read, refund_tenant_insert, public.check_shop_refund_evidence, validate_shop_refund.



## 056_daycare_receipt_verification.js

Change topic: daycare receipt verification. Source: backend/src/db/migrations/056_daycare_receipt_verification.js.

Additional CREATE TABLE names detected in SQL: daycare_payment_settings, daycare_payment_requests, daycare_payment_resolutions, payment_reference_claims.

SQL function/trigger/policy/index names: daycare_one_open_invoice_payment, daycare_one_open_order_payment, daycare_payment_review, tenant_scope, public.protect_daycare_payment_resolution, protect_resolution, public.protect_daycare_payment_terms, protect_daycare_payment_terms, public.protect_global_payment_claim, protect_global_claim, public.payment_reference_key, public.claim_subscription_reference_globally, subscription_global_reference_claim, public.daycare_payment_reference_available, public.claim_daycare_payment_reference.



## 057_push_notifications.js

Change topic: push notifications. Source: backend/src/db/migrations/057_push_notifications.js.

Additional CREATE TABLE names detected in SQL: push_devices, push_message_deliveries.

SQL function/trigger/policy/index names: push_message_deliveries_ready, tenant_scope, public.enqueue_message_push, enqueue_message_push_after_insert, public.push_pending_tenants.



## 058_push_activity.js

Change topic: push activity. Source: backend/src/db/migrations/058_push_activity.js.

Additional CREATE TABLE names detected in SQL: push_activity_deliveries.

SQL function/trigger/policy/index names: push_activity_ready, tenant_scope, public.enqueue_child_activity_push, push_daily_report, push_attendance, public.enqueue_announcement_push, push_announcement, public.push_pending_tenants, push_devices_one_active_token, public.register_push_token.



## 059_health_push_classification.js

Change topic: health push classification. Source: backend/src/db/migrations/059_health_push_classification.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 060_ai_interactions.js

Change topic: ai interactions. Source: backend/src/db/migrations/060_ai_interactions.js.

Additional CREATE TABLE names detected in SQL: ai_interactions.

SQL function/trigger/policy/index names: idx_ai_interactions_user_created, tenant_scope.



## 061_user_portrait.js

Change topic: user portrait. Source: backend/src/db/migrations/061_user_portrait.js.

Table declarations: users (alterTable, line 3); users (alterTable, line 6).

Column/type declarations: photo_url (text).



## 062_transactional_email.js

Change topic: transactional email. Source: backend/src/db/migrations/062_transactional_email.js.

Additional CREATE TABLE names detected in SQL: email_challenges, email_outbox.

SQL function/trigger/policy/index names: email_challenges_account, email_outbox_pending, control_scope, tenant_scope, public.invalidate_email_verification, email_address_changed, platform_email_address_changed, public.enqueue_email_events, email_users, email_messages, email_reports, email_attendance, email_health, email_announcements, email_alerts, email_invoices, email_care_receipts, email_orders, public.enqueue_application_email, email_application.



## 063_daily_report_sessions_and_photos.js

Change topic: daily report sessions and photos. Source: backend/src/db/migrations/063_daily_report_sessions_and_photos.js.

Table declarations: daily_reports (alterTable, line 13); daily_reports (alterTable, line 20); daily_reports (alterTable, line 36).

Column/type declarations: session (string), photo_url (text).



## 064_family_registration_details.js

Change topic: family registration details. Source: backend/src/db/migrations/064_family_registration_details.js.

Table declarations: children (alterTable, line 3); children (alterTable, line 6).

Column/type declarations: registration_details (jsonb).



## 065_user_preferred_language.js

Change topic: user preferred language. Source: backend/src/db/migrations/065_user_preferred_language.js.

Table declarations: users (alterTable, line 4); platform_accounts (alterTable, line 13); users (alterTable, line 24); platform_accounts (alterTable, line 31).

Column/type declarations: preferred_language (string).



## 066_remove_oromic_language.js

Change topic: remove oromic language. Source: backend/src/db/migrations/066_remove_oromic_language.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 067_report_meal_photos.js

Change topic: report meal photos. Source: backend/src/db/migrations/067_report_meal_photos.js.

Table declarations: report_meals (alterTable, line 12); report_meals (alterTable, line 21).

Column/type declarations: photo_url (text).



## 068_production_reference_roles.js

Change topic: production reference roles. Source: backend/src/db/migrations/068_production_reference_roles.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 069_payment_session_cancellation.js

Change topic: payment session cancellation. Source: backend/src/db/migrations/069_payment_session_cancellation.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 070_ai_chat_sessions.js

Change topic: ai chat sessions. Source: backend/src/db/migrations/070_ai_chat_sessions.js.

Additional CREATE TABLE names detected in SQL: ai_sessions.

SQL function/trigger/policy/index names: idx_ai_sessions_user_updated, tenant_scope, idx_ai_interactions_session.



## 071_report_activity_and_sleep_photos.js

Change topic: report activity and sleep photos. Source: backend/src/db/migrations/071_report_activity_and_sleep_photos.js.

Table declarations: report_activities (alterTable, line 13); daily_reports (alterTable, line 20); report_activities (alterTable, line 29); daily_reports (alterTable, line 36).

Column/type declarations: photo_url (text), sleep_photo_url (text).



## 072_daycare_payment_session_cancel.js

Change topic: daycare payment session cancel. Source: backend/src/db/migrations/072_daycare_payment_session_cancel.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 073_billing_push_and_due_notifications.js

Change topic: billing push and due notifications. Source: backend/src/db/migrations/073_billing_push_and_due_notifications.js.

SQL function/trigger/policy/index names: public.enqueue_child_invoice_push, push_child_invoice, public.due_invoice_tenants.



## 074_daycare_logo_and_scoped_receipt_claims.js

Change topic: daycare logo and scoped receipt claims. Source: backend/src/db/migrations/074_daycare_logo_and_scoped_receipt_claims.js.

SQL function/trigger/policy/index names: public.claim_subscription_reference_globally, public.daycare_payment_reference_available, public.claim_daycare_payment_reference.



## 075_comprehensive_push_notifications.js

Change topic: comprehensive push notifications. Source: backend/src/db/migrations/075_comprehensive_push_notifications.js.

SQL function/trigger/policy/index names: public.fill_push_activity_dedupe, push_activity_fill_dedupe, public.enqueue_child_activity_push, push_health_record, public.enqueue_alert_push, push_alert, public.enqueue_event_push, push_event, public.enqueue_care_receipt_push, push_care_payment, public.enqueue_order_push, push_order, public.enqueue_child_invoice_push, public.enqueue_announcement_push.



## 076_multi_daycare_parents_and_onboarding.js

Change topic: multi daycare parents and onboarding. Source: backend/src/db/migrations/076_multi_daycare_parents_and_onboarding.js.

SQL function/trigger/policy/index names: users_non_parent_email_unique, users_parent_daycare_email_unique, idx_users_parent_normalized_email.



## 077_daycare_business_tin.js

Change topic: daycare business tin. Source: backend/src/db/migrations/077_daycare_business_tin.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 078_platform_support_messages.js

Change topic: platform support messages. Source: backend/src/db/migrations/078_platform_support_messages.js.

Additional CREATE TABLE names detected in SQL: platform_support_messages.

SQL function/trigger/policy/index names: idx_platform_support_messages_status_created, idx_platform_support_messages_email, idx_platform_support_messages_daycare_id, platform_support_messages_control, public.ti_audit_actor, control_audit_read, control_audit_insert.



## 079_subscription_alert_kinds.js

Change topic: subscription alert kinds. Source: backend/src/db/migrations/079_subscription_alert_kinds.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



# Appendix D. Complete inspected application-file and named-function index

This index lets you find the source behind every inspected application module, screen, helper, worker and migration. A function is a named reusable operation in code; component functions produce UI, while event handlers react to user actions. Names and line numbers are extracted from the snapshot. Anonymous callbacks, object methods and generated runtime routes may not have standalone entries. The full file list, line counts and SHA-256 fingerprints are also saved in source-inventory.json beside this guide. Function names are a navigation aid, not an assertion that every helper is active or individually tested.



## backend/server.js

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 126 lines.

Named operations: isTransientStartupError (line 23); verifyRuntimeWithRetry (line 24); runEmail (line 56); runPush (line 60); activateChanges (line 62); runBilling (line 66); runDueBilling (line 70); run (line 76).



## backend/src/app.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 306 lines.

Named operations: normalizeConfiguredOrigin (line 80); isSameOriginRequest (line 94); isAllowedOrigin (line 112).



## backend/src/config/database-connection.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 32 lines.

Named operations: databaseConnection (line 5).



## backend/src/config/daycare-auth.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 82 lines.

Named operations: loadDaycareAuthConfig (line 8).



## backend/src/config/db.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 51 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/config/knexfile.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 31 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/config/logger.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 56 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/config/password-policy.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 7 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/config/single-instance.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 55 lines.

Named operations: acquireInstance (line 6); lost (line 10); runCoordinatedJob (line 36).



## backend/src/db/runtime-policy.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 72 lines.

Named operations: verifyRole (line 10); verifyRuntime (line 26).



## backend/src/db/seeds/001_seed_roles.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 22 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/db/seeds/002_seed_test_users.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 92 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/db/seeds/003_seed_groups_and_children.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 116 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/db/tenant-evidence-integrity.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 32 lines.

Named operations: inspectEvidence (line 23).



## backend/src/db/tenant-integrity.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 43 lines.

Named operations: inspect (line 18).



## backend/src/db/tenant-pool.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 93 lines.

Named operations: withTenant (line 4); currentTenant (line 8); createTenantPool (line 11); connect (line 12); establish (line 19); execute (line 23).



## backend/src/i18n/messages.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 278 lines.

Named operations: normalizeLanguage (line 3); fillTemplate (line 10); getMessages (line 267).



## backend/src/middleware/auth-rate-limit.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 15 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/middleware/auth.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 83 lines.

Named operations: auth (line 15).



## backend/src/middleware/errorHandler.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 91 lines.

Named operations: errorHandler (line 14).



## backend/src/middleware/frontend.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 92 lines.

Named operations: resolveExternalApkUrl (line 9); sendApkHeaders (line 22); frontendRouter (line 31).



## backend/src/middleware/rbac.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 40 lines.

Named operations: allowRoles (line 21); middleware (line 22).



## backend/src/middleware/subscription-access.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 61 lines.

Named operations: isCareWrite (line 26); createSubscriptionAccess (line 30).



## backend/src/middleware/tenant.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 50 lines.

Named operations: enforceTenant (line 13).



## backend/src/middleware/validator.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 40 lines.

Named operations: validate (line 21).



## backend/src/modules/account-recovery/index.js

Preview/recovery account security and recovery workflow helpers.

Source length: 234 lines.

Named operations: validate (line 19); validateChange (line 29); recoveryTable (line 36); principalColumns (line 40); mailAad (line 46); createAccountRecovery (line 52); queue (line 60); lockPrincipal (line 69); audit (line 90); consumeAndRevoke (line 102); router (line 195); boundary (line 197).



## backend/src/modules/ai-guide/ai-guide.controller.js

Question validation, safety redirection, provider calls, prepared guidance and private chat history.

Source length: 63 lines.

Named operations: getGuidance (line 8); getHistory (line 17); listSessions (line 28); createSession (line 38); deleteSession (line 47).



## backend/src/modules/ai-guide/ai-guide.routes.js

Question validation, safety redirection, provider calls, prepared guidance and private chat history.

Source length: 22 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/ai-guide/ai-guide.service.js

Question validation, safety redirection, provider calls, prepared guidance and private chat history.

Source length: 446 lines.

Named operations: generateRuleBasedAnswer (line 23); deriveSessionTitle (line 61); callNvidiaNIM (line 70); getGuidance (line 124); persistInteraction (line 181); listSessions (line 333); createSession (line 361); deleteSession (line 388); getHistory (line 409).



## backend/src/modules/ai-guide/ai-guide.validator.js

Question validation, safety redirection, provider calls, prepared guidance and private chat history.

Source length: 25 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/ai-guide/provider.js

Question validation, safety redirection, provider calls, prepared guidance and private chat history.

Source length: 141 lines.

Named operations: createProvider (line 5).



## backend/src/modules/ai-guide/safety-classifier.js

Question validation, safety redirection, provider calls, prepared guidance and private chat history.

Source length: 102 lines.

Named operations: normalizeSafetyText (line 16); classifySafetyIntent (line 65).



## backend/src/modules/analytics/plus-analytics.routes.js

Plus management reports, comparisons, stock and occupancy evidence, and CSV output.

Source length: 13 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/analytics/plus-analytics.service.js

Plus management reports, comparisons, stock and occupancy evidence, and CSV output.

Source length: 150 lines.

Named operations: fail (line 2); today (line 3); dateValid (line 4); shift (line 5); range (line 6); groupAttendance (line 19); cents (line 29); money (line 30); change (line 31); bound (line 35); actor (line 36); createAnalyticsService (line 38); policy (line 39); period (line 40); report (line 87); csvCell (line 131); csv (line 132).



## backend/src/modules/attendance/attendance.controller.js

Scoped child attendance history, lists and summary calculations.

Source length: 50 lines.

Named operations: recordAttendance (line 8); getChildAttendance (line 17); listAttendance (line 26); getAttendanceSummary (line 35).



## backend/src/modules/attendance/attendance.routes.js

Scoped child attendance history, lists and summary calculations.

Source length: 20 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/attendance/attendance.service.js

Scoped child attendance history, lists and summary calculations.

Source length: 286 lines.

Named operations: recordAttendance (line 14); getChildAttendance (line 19); listAttendance (line 86); getAttendanceSummary (line 146).



## backend/src/modules/attendance/attendance.validator.js

Scoped child attendance history, lists and summary calculations.

Source length: 18 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/audit/audit.controller.js

Audit writing and role/tenant-scoped retrieval.

Source length: 20 lines.

Named operations: listAuditLogs (line 8).



## backend/src/modules/audit/audit.routes.js

Audit writing and role/tenant-scoped retrieval.

Source length: 13 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/audit/audit.service.js

Audit writing and role/tenant-scoped retrieval.

Source length: 80 lines.

Named operations: logAudit (line 15); listAuditLogs (line 37).



## backend/src/modules/audit/audit.validator.js

Audit writing and role/tenant-scoped retrieval.

Source length: 2 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/auth-security/index.js

Shared authentication security primitives and preview-session support.

Source length: 101 lines.

Named operations: hash (line 5); randomToken (line 6); failure (line 7); safeError (line 8); transaction (line 13); createSecurity (line 27); derive (line 36); decode (line 59); budgetKey (line 71); bounds (line 72).



## backend/src/modules/auth/auth.controller.js

Mounted login, JWT state, logout, password changes, language and workspace switching.

Source length: 144 lines.

Named operations: login (line 11); switchDaycare (line 34); logout (line 59); me (line 76); forgotPassword (line 85); resetPassword (line 94); changePassword (line 103); register (line 112); updateLanguage (line 133).



## backend/src/modules/auth/auth.routes.js

Mounted login, JWT state, logout, password changes, language and workspace switching.

Source length: 42 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/auth/auth.service.js

Mounted login, JWT state, logout, password changes, language and workspace switching.

Source length: 295 lines.

Named operations: failure (line 14); hash (line 17); emailValue (line 19); rejectSharedOperatorCredential (line 26); validateNewPassword (line 31); buildWorkspaceClaims (line 37); signUserToken (line 47); publicProfile (line 64); login (line 82); getCurrentUser (line 116); switchDaycare (line 122); forgotPassword (line 176); resetPassword (line 207); changePassword (line 242); register (line 275); logout (line 279); updatePreferredLanguage (line 287).



## backend/src/modules/auth/auth.validator.js

Mounted login, JWT state, logout, password changes, language and workspace switching.

Source length: 42 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/auth/legacy-inbox.js

Mounted login, JWT state, logout, password changes, language and workspace switching.

Source length: 75 lines.

Named operations: unavailable (line 10); createLegacyInbox (line 12); assertAvailable (line 13); key (line 19); messagePath (line 25); enqueue (line 30); list (line 44); view (line 59).



## backend/src/modules/auth/legacy-security.js

Mounted login, JWT state, logout, password changes, language and workspace switching.

Source length: 121 lines.

Named operations: secret (line 15); authState (line 20); matchesState (line 28); activeAccount (line 33); workspaceSig (line 38); findAccountsByEmail (line 46); findAccount (line 58); verifiedWorkspaces (line 69); lockAccount (line 89); transaction (line 102).



## backend/src/modules/billing-automation/routes.js

Reviewed recurring fees, previews, generation runs, reminders and delivery worker.

Source length: 45 lines.

Named operations: wrap (line 8).



## backend/src/modules/billing-automation/service.js

Reviewed recurring fees, previews, generation runs, reminders and delivery worker.

Source length: 128 lines.

Named operations: fail (line 5); validate (line 15); hash (line 18); configOf (line 19); previewHash (line 20); localDay (line 22); minor (line 23); decimal (line 24); discountedFee (line 25); transaction (line 26); admin (line 27); audit (line 29); roster (line 30); createBillingAutomation (line 40); settings (line 42); preview (line 43); save (line 50); history (line 70).

Named operations: generate (line 78); enqueue (line 100); parentReminders (line 112); readReminder (line 117); parentPreferences (line 118); emailPreference (line 124).



## backend/src/modules/billing-automation/worker.js

Reviewed recurring fees, previews, generation runs, reminders and delivery worker.

Source length: 94 lines.

Named operations: createBillingWorker (line 7); eligible (line 9); deliver (line 28); runDaycare (line 70); run (line 77); fromEnvironment (line 84).



## backend/src/modules/biometric/biometric.controller.js

Enrollment metadata, slot ownership, candidate lookup, revocation and unavailable standalone verification.

Source length: 70 lines.

Named operations: enroll (line 8); getSlots (line 17); identify (line 26); verify (line 35); getGuardianBiometric (line 44); revokeGuardianBiometric (line 53).



## backend/src/modules/biometric/biometric.routes.js

Enrollment metadata, slot ownership, candidate lookup, revocation and unavailable standalone verification.

Source length: 26 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/biometric/biometric.service.js

Enrollment metadata, slot ownership, candidate lookup, revocation and unavailable standalone verification.

Source length: 356 lines.

Named operations: storedSlot (line 13); enroll (line 24); getAvailableSlots (line 123); identifyGuardianBySlot (line 198); verify (line 241); getGuardianBiometric (line 248); revokeGuardianBiometric (line 287).



## backend/src/modules/biometric/biometric.validator.js

Enrollment metadata, slot ownership, candidate lookup, revocation and unavailable standalone verification.

Source length: 36 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/biometric/lookup-limiter.js

Enrollment metadata, slot ownership, candidate lookup, revocation and unavailable standalone verification.

Source length: 15 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/children/children.care.service.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 56 lines.

Named operations: conflict (line 3); careWrite (line 6); addContact (line 31); updateContact (line 35); deleteContact (line 39); addInstruction (line 43); updateInstruction (line 47); deleteInstruction (line 51).



## backend/src/modules/children/children.controller.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 24 lines.

Named operations: listChildren (line 5); createChild (line 6); getChild (line 7); updateChild (line 8); addGuardian (line 9); getGuardians (line 10); removeGuardian (line 11); addContact (line 13); updateContact (line 14); deleteContact (line 15); addInstruction (line 17); updateInstruction (line 18); deleteInstruction (line 19); enrollFamily (line 20); assignCaregiver (line 21).



## backend/src/modules/children/children.parent.routes.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 32 lines.

Named operations: atomicRequired (line 25).



## backend/src/modules/children/children.parent.service.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 371 lines.

Named operations: assertParentOwnsChild (line 17); listMyChildren (line 42); getMyChild (line 67); updateCareInstructions (line 117); updateEmergencyContacts (line 185); markProfileComplete (line 240); updateChildProfile (line 256).



## backend/src/modules/children/children.profile-save.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 106 lines.

Named operations: fail (line 7); authorize (line 35); read (line 47); execute (line 59); handler (line 101).



## backend/src/modules/children/children.routes.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 43 lines.

Named operations: pickupAction (line 17).



## backend/src/modules/children/children.service.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 757 lines.

Named operations: validateAssignment (line 12); isParentLinked (line 33); listChildren (line 44); createChild (line 111); getChild (line 234); updateChild (line 304); addGuardian (line 353); getGuardians (line 413); removeGuardian (line 454); enrollFamily (line 484); assignCaregiver (line 700).



## backend/src/modules/children/children.validator.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 131 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/children/pickup-guardians.service.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 78 lines.

Named operations: fail (line 7); assertChild (line 9); list (line 25); request (line 39); review (line 63).



## backend/src/modules/communication/communication.controller.js

Direct messages, read state, oversight, audiences, announcements, meal plans and alerts.

Source length: 107 lines.

Named operations: createAnnouncement (line 10); listAnnouncements (line 19); sendMessage (line 29); listMessages (line 39); markMessageRead (line 48); createAlert (line 59); listAlerts (line 68); listMealPlans (line 77); listContacts (line 86).



## backend/src/modules/communication/communication.routes.js

Direct messages, read state, oversight, audiences, announcements, meal plans and alerts.

Source length: 50 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/communication/communication.service.js

Direct messages, read state, oversight, audiences, announcements, meal plans and alerts.

Source length: 526 lines.

Named operations: createAnnouncement (line 15); listAnnouncements (line 70); listMealPlans (line 134); sendMessage (line 153); listMessages (line 210); reviewMessages (line 250); markMessageRead (line 281); createAlert (line 306); listAlerts (line 351); listContacts (line 389).



## backend/src/modules/communication/communication.validator.js

Direct messages, read state, oversight, audiences, announcements, meal plans and alerts.

Source length: 38 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/dashboard/dashboard.controller.js

Operational dashboard aggregate queries.

Source length: 5 lines.

Named operations: getStats (line 3).



## backend/src/modules/dashboard/dashboard.routes.js

Operational dashboard aggregate queries.

Source length: 15 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/dashboard/dashboard.service.js

Operational dashboard aggregate queries.

Source length: 101 lines.

Named operations: getStats (line 9).



## backend/src/modules/daycare-auth/controller.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 72 lines.

Named operations: createController (line 7); authenticated (line 11); disabledProvisioning (line 67).



## backend/src/modules/daycare-auth/errors.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 17 lines.

Named operations: failure (line 3); unavailable (line 9).



## backend/src/modules/daycare-auth/index.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 76 lines.

Named operations: createDaycareAuth (line 15); validate (line 48).



## backend/src/modules/daycare-auth/middleware.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 34 lines.

Named operations: noStore (line 8); createAuthenticate (line 14).



## backend/src/modules/daycare-auth/repository.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 58 lines.

Named operations: createRepository (line 7).



## backend/src/modules/daycare-auth/runtime.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 26 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/daycare-auth/service.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 100 lines.

Named operations: profile (line 13); validPrincipal (line 23); createService (line 28).



## backend/src/modules/daycare-auth/tokens.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 49 lines.

Named operations: newToken (line 7); hashToken (line 8); csrfToken (line 9); credentials (line 12); checkOrigin (line 29); checkCookieProof (line 36).



## backend/src/modules/daycare-auth/validator.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 43 lines.

Named operations: validateLogin (line 14); validateLoginInput (line 22); checkTenantSelectors (line 28).



## backend/src/modules/daycare-payments/receipt-evidence.js

Parent payment requests, image extraction, evidence verification, review and reconciliation.

Source length: 90 lines.

Named operations: readReceiptImage (line 7); extractedReceipt (line 25); telebirrDate (line 44); providerReceipt (line 57).



## backend/src/modules/daycare-payments/receipt-extractor-worker.js

Parent payment requests, image extraction, evidence verification, review and reconciliation.

Source length: 35 lines.

Named operations: extract (line 7).



## backend/src/modules/daycare-payments/receipt-extractor.js

Parent payment requests, image extraction, evidence verification, review and reconciliation.

Source length: 78 lines.

Named operations: labelledValues (line 16); unique (line 24); candidate (line 29); cbeCandidate (line 34); receiptFromText (line 39); extractDaycareReceipt (line 56).



## backend/src/modules/daycare-payments/routes.js

Parent payment requests, image extraction, evidence verification, review and reconciliation.

Source length: 21 lines.

Named operations: wrap (line 7).



## backend/src/modules/daycare-payments/service.js

Parent payment requests, image extraction, evidence verification, review and reconciliation.

Source length: 280 lines.

Named operations: fail (line 9); money (line 10); decimal (line 11); name (line 12); nameTokens (line 13); payerMatches (line 14); notifyDaycarePortal (line 23); account (line 24); disabled (line 25); validate (line 45); uuid (line 46); safe (line 47); aliasesFor (line 50); createDaycarePayments (line 52); actor (line 54); tx (line 59); audit (line 60); settings (line 61).

Named operations: saveSettings (line 62); receivingAccounts (line 73); target (line 74); lockTarget (line 78); own (line 79); create (line 82); cancel (line 98); recover (line 111); decorated (line 112); get (line 113); list (line 114); available (line 120); claim (line 121); pending (line 122); settle (line 126); verify (line 148); review (line 247); resolve (line 266).



## backend/src/modules/daycare-users/controller.js

Separate daycare-user repository/service/controller implementation associated with the preview architecture.

Source length: 29 lines.

Named operations: createController (line 3); handle (line 4).



## backend/src/modules/daycare-users/index.js

Separate daycare-user repository/service/controller implementation associated with the preview architecture.

Source length: 33 lines.

Named operations: createDaycareUsers (line 9).



## backend/src/modules/daycare-users/repository.js

Separate daycare-user repository/service/controller implementation associated with the preview architecture.

Source length: 150 lines.

Named operations: createRepository (line 8); transaction (line 9); lockDaycare (line 27); lockUsers (line 34); list (line 46); emailExists (line 63); findProvisionableRole (line 71); insert (line 79); get (line 88); update (line 96); updateStatus (line 104); revokeSessions (line 112); invalidateRecovery (line 125); audit (line 137).



## backend/src/modules/daycare-users/service.js

Separate daycare-user repository/service/controller implementation associated with the preview architecture.

Source length: 150 lines.

Named operations: error (line 8); safeError (line 10); principal (line 20); createService (line 30); run (line 31); context (line 35); targetId (line 55); requireAvailableEmail (line 59); requireManagedTarget (line 65); writeProfile (line 99).



## backend/src/modules/daycare-users/validator.js

Separate daycare-user repository/service/controller implementation associated with the preview architecture.

Source length: 58 lines.

Named operations: positiveInteger (line 5); validateData (line 39); validate (line 46).



## backend/src/modules/email/auth-codes.js

Email challenges, encrypted outbox, portal links, SMTP transport and delivery processing.

Source length: 124 lines.

Named operations: fail (line 7); account (line 10); eligible (line 18); state (line 19); digest (line 23); equal (line 24); createEmailAuth (line 26); request (line 27); confirm (line 58).



## backend/src/modules/email/outbox.js

Email challenges, encrypted outbox, portal links, SMTP transport and delivery processing.

Source length: 26 lines.

Named operations: key (line 3); seal (line 7); open (line 13); enqueue (line 18).



## backend/src/modules/email/portal-url.js

Email challenges, encrypted outbox, portal links, SMTP transport and delivery processing.

Source length: 14 lines.

Named operations: portalUrl (line 2).



## backend/src/modules/email/routes.js

Email challenges, encrypted outbox, portal links, SMTP transport and delivery processing.

Source length: 27 lines.

Named operations: action (line 11).



## backend/src/modules/email/transport.js

Email challenges, encrypted outbox, portal links, SMTP transport and delivery processing.

Source length: 26 lines.

Named operations: createMailer (line 4).



## backend/src/modules/email/worker.js

Email challenges, encrypted outbox, portal links, SMTP transport and delivery processing.

Source length: 143 lines.

Named operations: createEmailWorker (line 7); link (line 10); resolve (line 11); check (line 61); run (line 104).



## backend/src/modules/events/events.controller.js

Calendar events, edits, cancellation and scoped retrieval.

Source length: 50 lines.

Named operations: listEvents (line 8); createEvent (line 17); updateEvent (line 26); cancelEvent (line 35).



## backend/src/modules/events/events.routes.js

Calendar events, edits, cancellation and scoped retrieval.

Source length: 42 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/events/events.service.js

Calendar events, edits, cancellation and scoped retrieval.

Source length: 191 lines.

Named operations: listEvents (line 18); createEvent (line 54); updateEvent (line 79); cancelEvent (line 151).



## backend/src/modules/events/events.validator.js

Calendar events, edits, cancellation and scoped retrieval.

Source length: 53 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/finances/due-worker.js

Care-fee invoices, cash receipts, parent bills, overview and due-notice worker.

Source length: 72 lines.

Named operations: createDueBillingWorker (line 10); processDaycare (line 13); run (line 46).



## backend/src/modules/finances/finances.controller.js

Care-fee invoices, cash receipts, parent bills, overview and due-notice worker.

Source length: 99 lines.

Named operations: getOverview (line 13); listInvoices (line 24); getInvoice (line 35); createInvoice (line 46); generateMonthlyInvoices (line 57); recordPayment (line 68); getParentBills (line 79).



## backend/src/modules/finances/finances.routes.js

Care-fee invoices, cash receipts, parent bills, overview and due-notice worker.

Source length: 85 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/finances/finances.service.js

Care-fee invoices, cash receipts, parent bills, overview and due-notice worker.

Source length: 686 lines.

Named operations: getOverview (line 21); listInvoices (line 121); getInvoiceById (line 200); createInvoice (line 252); generateMonthlyInvoices (line 341); recordPayment (line 469); toMinor (line 474); listParentInvoices (line 626).



## backend/src/modules/groups/groups.controller.js

Classroom/group listing, creation, versioned edits and deletion checks.

Source length: 8 lines.

Named operations: listGroups (line 3); createGroup (line 4); updateGroup (line 5); deleteGroup (line 6).



## backend/src/modules/groups/groups.routes.js

Classroom/group listing, creation, versioned edits and deletion checks.

Source length: 18 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/groups/groups.service.js

Classroom/group listing, creation, versioned edits and deletion checks.

Source length: 184 lines.

Named operations: listGroups (line 11); createGroup (line 30); updateGroup (line 65); deleteGroup (line 153).



## backend/src/modules/health/health.controller.js

Health/incident observations, scoped history and parent-notified status.

Source length: 40 lines.

Named operations: createRecord (line 8); getChildHealth (line 17); markNotified (line 26).



## backend/src/modules/health/health.routes.js

Health/incident observations, scoped history and parent-notified status.

Source length: 19 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/health/health.service.js

Health/incident observations, scoped history and parent-notified status.

Source length: 196 lines.

Named operations: createRecord (line 16); getChildHealth (line 79); markNotified (line 135).



## backend/src/modules/health/health.validator.js

Health/incident observations, scoped history and parent-notified status.

Source length: 20 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/mfa-auth/index.js

OTP/MFA primitives in the alternative authentication design.

Source length: 281 lines.

Named operations: principalFields (line 14); principalScope (line 19); failureKey (line 25); challengePrincipal (line 29); createMfaAuth (line 39); now (line 48); audit (line 54); factorsForUpdate (line 67); revokeOutstanding (line 74); insertChallenge (line 82); lockPrincipal (line 93); discover (line 111); lockedChallenge (line 123); checkBudget (line 143); failedProof (line 147); run (line 159).



## backend/src/modules/mfa-auth/otp.js

OTP/MFA primitives in the alternative authentication design.

Source length: 29 lines.

Named operations: createTotp (line 5); verifiedStep (line 12); factorAad (line 23).



## backend/src/modules/notifications/notifications.controller.js

Aggregated inbox, user preferences, push device association and push processing.

Source length: 19 lines.

Named operations: getNotifications (line 7).



## backend/src/modules/notifications/notifications.routes.js

Aggregated inbox, user preferences, push device association and push processing.

Source length: 18 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/notifications/notifications.service.js

Aggregated inbox, user preferences, push device association and push processing.

Source length: 185 lines.

Named operations: getNotifications (line 11).



## backend/src/modules/notifications/preferences.js

Aggregated inbox, user preferences, push device association and push processing.

Source length: 136 lines.

Named operations: get (line 27); save (line 38).



## backend/src/modules/notifications/push-devices.js

Aggregated inbox, user preferences, push device association and push processing.

Source length: 25 lines.

Named operations: checkedToken (line 5); register (line 12); unregister (line 19).



## backend/src/modules/notifications/push-worker.js

Aggregated inbox, user preferences, push device association and push processing.

Source length: 250 lines.

Named operations: request (line 7); createPushWorker (line 25); provider (line 27); validSession (line 28); retry (line 48); deliver (line 56); deliverActivities (line 132); run (line 236).



## backend/src/modules/payments/payments.controller.js

Explicitly unavailable direct gateway, conditional development demo and order payment lookup.

Source length: 40 lines.

Named operations: initiatePayment (line 8); handleWebhook (line 17); getPaymentByOrder (line 26).



## backend/src/modules/payments/payments.routes.js

Explicitly unavailable direct gateway, conditional development demo and order payment lookup.

Source length: 29 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/payments/payments.service.js

Explicitly unavailable direct gateway, conditional development demo and order payment lookup.

Source length: 105 lines.

Named operations: demoEnabled (line 12); capabilities (line 13); simulatePayment (line 16); paymentUnavailable (line 47); initiatePayment (line 54); handleWebhook (line 62); getPaymentByOrder (line 69).



## backend/src/modules/payments/payments.validator.js

Explicitly unavailable direct gateway, conditional development demo and order payment lookup.

Source length: 17 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/platform-auth/index.js

Alternative platform authentication/session operations; activation must be checked separately.

Source length: 86 lines.

Named operations: createPlatformAuth (line 12); authenticate (line 26).



## backend/src/modules/platform-auth/service.js

Alternative platform authentication/session operations; activation must be checked separately.

Source length: 120 lines.

Named operations: profile (line 10); createService (line 12); transaction (line 13).



## backend/src/modules/platform-auth/tokens.js

Alternative platform authentication/session operations; activation must be checked separately.

Source length: 46 lines.

Named operations: hashToken (line 7); csrfToken (line 8); credentials (line 11); checkOrigin (line 26); checkCookieProof (line 33).



## backend/src/modules/platform-auth/validator.js

Alternative platform authentication/session operations; activation must be checked separately.

Source length: 50 lines.

Named operations: validate (line 23); validateLoginInput (line 28); validateSetupInput (line 29); validateVerifyInput (line 30); validateBootstrapInput (line 31); jsonInput (line 39).



## backend/src/modules/portal/pickup-photo.js

Admin/staff snapshots, timed desk duties, attendance, transactional pickup and center settings.

Source length: 5 lines.

Named operations: photoRevision (line 3).



## backend/src/modules/portal/policy.js

Admin/staff snapshots, timed desk duties, attendance, transactional pickup and center settings.

Source length: 5 lines.

Named operations: failure (line 1); shiftError (line 2); transitionError (line 3).



## backend/src/modules/portal/portal.routes.js

Admin/staff snapshots, timed desk duties, attendance, transactional pickup and center settings.

Source length: 22 lines.

Named operations: wrap (line 7); snapshot (line 11).



## backend/src/modules/portal/portal.service.js

Admin/staff snapshots, timed desk duties, attendance, transactional pickup and center settings.

Source length: 371 lines.

Named operations: queryRows (line 6); transaction (line 7); audit (line 12); activeActor (line 17); assertScope (line 26); pickupChild (line 38); saveDuty (line 48); revokeDuty (line 71); recordAttendance (line 82); checkout (line 94); snapshot (line 152); attachReportDetails (line 194); updateSettings (line 327); renewPlan (line 366).



## backend/src/modules/realtime/hub.js

Authenticated WebSockets, PostgreSQL event bus and coarse resource invalidation.

Source length: 242 lines.

Named operations: authenticateToken (line 14); done (line 20); mayType (line 28); createPgRealtimeBus (line 39); listen (line 45); scheduleReconnect (line 58); createHub (line 96); authorized (line 102); send (line 113); deliverLocal (line 117); publish (line 138); upgrade (line 184); attachRealtime (line 214); buildMessageEvent (line 215); eventFor (line 226); publishMessage (line 231); publishRead (line 232); publishPickup (line 233).

Named operations: publishResource (line 238).



## backend/src/modules/realtime/resource-invalidation.js

Authenticated WebSockets, PostgreSQL event bus and coarse resource invalidation.

Source length: 40 lines.

Named operations: resourceForMutation (line 23); notifySuccessfulMutation (line 29).



## backend/src/modules/reports/reports.controller.js

Daily report headers, meals, activities, photos, history and completion views.

Source length: 50 lines.

Named operations: createReport (line 8); getReport (line 17); getChildReports (line 26); listReports (line 35).



## backend/src/modules/reports/reports.routes.js

Daily report headers, meals, activities, photos, history and completion views.

Source length: 20 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/reports/reports.service.js

Daily report headers, meals, activities, photos, history and completion views.

Source length: 434 lines.

Named operations: createReport (line 15); getReport (line 208); getChildReports (line 304); listReports (line 400).



## backend/src/modules/reports/reports.validator.js

Daily report headers, meals, activities, photos, history and completion views.

Source length: 52 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/saas/package-features.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 157 lines.

Named operations: catalogFeatures (line 6); featureTerms (line 10); sameFeatureTerms (line 17); effectiveFeatures (line 24); getDaycareFeatures (line 60); requireFeature (line 71); requirePackageFeature (line 87); subscriptionAlertOf (line 112).



## backend/src/modules/saas/saas.controller.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 315 lines.

Named operations: registerDaycare (line 12); getStats (line 22); getRevenue (line 32); listDaycares (line 42); getDaycare (line 52); approveDaycare (line 62); rejectDaycare (line 76); suspendDaycare (line 90); activateDaycare (line 100); listUsers (line 110); listAuditLogs (line 120); getSystemHealth (line 130); getBroadcast (line 140); setBroadcast (line 150); listApplications (line 160); getApplication (line 170); approveApplication (line 180); rejectApplication (line 194).

Named operations: purgeApplication (line 208); exportDaycareData (line 218); cancelSubscription (line 229); resumeSubscription (line 242); submitSupportMessage (line 255); listSupportMessages (line 265); updateSupportMessage (line 275).



## backend/src/modules/saas/saas.routes.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 195 lines.

Named operations: optionalAuth (line 17); run (line 29).



## backend/src/modules/saas/saas.service.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 2090 lines.

Named operations: slugify (line 29); registerDaycare (line 42); getPlatformStats (line 305); getPlatformRevenue (line 397); listDaycares (line 627); listApplications (line 778); getApplicationById (line 823); provisionDaycareFromApplicationLocked (line 853); approveApplication (line 974); rejectApplication (line 1061); purgeApplication (line 1122); getDaycareById (line 1147); approveDaycare (line 1243); rejectDaycare (line 1260); changeDaycareStatus (line 1273); suspendDaycare (line 1297); activateDaycare (line 1304); deleteDaycare (line 1308).

Named operations: getBroadcast (line 1336); setBroadcast (line 1338); listUsers (line 1354); listAuditLogs (line 1410); getSystemHealth (line 1448); exportDaycareData (line 1488); runScoped (line 1489); cancelDaycareSubscription (line 1605); resumeDaycareSubscription (line 1686); submitSupportMessage (line 1767); listSupportMessages (line 1893); updateSupportMessage (line 1987).



## backend/src/modules/saas/subscription-banks.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 78 lines.

Named operations: isBankAccount (line 8); cbeReceipt (line 9); invalid (line 10); receiptInput (line 42); referenceMatches (line 59).



## backend/src/modules/saas/subscription-change-worker.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 13 lines.

Named operations: createSubscriptionChangeWorker (line 3); run (line 5).



## backend/src/modules/saas/subscription-changes.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 65 lines.

Named operations: fail (line 4); sameTime (line 5); openChange (line 6); conflictingPayment (line 7); event (line 9); scheduleLocked (line 13); cancelLocked (line 25); applyScheduledLocked (line 36).



## backend/src/modules/saas/subscription-payments.ocr.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 73 lines.

Named operations: failure (line 7); candidates (line 9); add (line 11); runTesseractJs (line 26); extract (line 41); finish (line 56).



## backend/src/modules/saas/subscription-payments.routes.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 58 lines.

Named operations: id (line 15); run (line 17).



## backend/src/modules/saas/subscription-payments.service.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 822 lines.

Named operations: fail (line 13); validate (line 14); secretHash (line 19); verifySecret (line 20); telebirrPhone (line 25); verificationSummary (line 82); verificationMessage (line 89); safeIntent (line 103); canonicalReference (line 112); cents (line 118); parseMoneyCents (line 124); formatCents (line 133); cleanField (line 139); addisDate (line 144); addisDateTime (line 147); isDateOnlyValue (line 151); extractFeeCents (line 152); account (line 166).

Named operations: accountsMatch (line 167); personName (line 181); nameMatches (line 182); providerData (line 186); evaluateVerifiedPayment (line 197); matchesVerifiedPayment (line 398); transaction (line 401); claimReferences (line 407); authoritativeReference (line 426); recoveryMailer (line 430); createPaymentService (line 449); getRecoverySender (line 456); blankAccounts (line 462); configuredAccounts (line 463); receivingAccount (line 468); getSettings (line 477); updateSettings (line 478); publicSettings (line 495).

Named operations: create (line 500); createRenewal (line 521); cancel (line 555); status (line 567); resumeRenewal (line 585); verify (line 592); list (line 665); resolve (line 731); review (line 758); recover (line 794).



## backend/src/modules/saas/subscription-reminders.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 92 lines.

Named operations: createReminderWorker (line 4); run (line 5); fromEnvironment (line 84).



## backend/src/modules/saas/subscriptions.service.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 301 lines.

Named operations: fail (line 7); validate (line 8); termsFor (line 30); addBillingPeriod (line 33); stateOf (line 45); matchesRenewalTerms (line 50); applyRenewalLocked (line 59); transaction (line 96); createSubscriptions (line 101); catalog (line 102); updatePackage (line 103); summary (line 115); authorizeRenewalRestart (line 140); applicationStatus (line 173); action (line 236); applyVerifiedRenewal (line 279); activateDueChange (line 289).



## backend/src/modules/saas/veritas-client.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 129 lines.

Named operations: messageFor (line 22); failure (line 23); readJson (line 25); lookupVeritas (line 40).



## backend/src/modules/search/search.controller.js

Bounded cross-entity search with role, tenant and feature filtering.

Source length: 19 lines.

Named operations: search (line 7).



## backend/src/modules/search/search.routes.js

Bounded cross-entity search with role, tenant and feature filtering.

Source length: 13 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/search/search.service.js

Bounded cross-entity search with role, tenant and feature filtering.

Source length: 170 lines.

Named operations: globalSearch (line 9).



## backend/src/modules/staff-scheduling/staff-scheduling.routes.js

Templates, conflict preview, publication, availability, leave and substitution.

Source length: 21 lines.

Named operations: run (line 8); numberId (line 9).



## backend/src/modules/staff-scheduling/staff-scheduling.service.js

Templates, conflict preview, publication, availability, leave and substitution.

Source length: 167 lines.

Named operations: fail (line 4); valid (line 5); dayPlus (line 17); today (line 18); hash (line 19); overlaps (line 20); expandRules (line 21); shiftProblems (line 34); createStaffScheduling (line 43); transaction (line 47); actor (line 48); lockStaff (line 57); audit (line 63); notify (line 64); overview (line 67); createTemplate (line 80); setTemplateEnabled (line 88); plan (line 92).

Named operations: preview (line 106); publish (line 107); saveAvailability (line 124); requestLeave (line 129); reviewLeave (line 138); substitute (line 149).



## backend/src/modules/store/store-refunds.service.js

Categories, products, stock, orders, cash settlement and recorded refunds.

Source length: 59 lines.

Named operations: fail (line 4); cents (line 16); publicRefund (line 17); createRefundService (line 18); record (line 19).



## backend/src/modules/store/store.controller.js

Categories, products, stock, orders, cash settlement and recorded refunds.

Source length: 120 lines.

Named operations: listProducts (line 8); createProduct (line 17); updateProduct (line 26); placeOrder (line 35); listMyOrders (line 44); listAllOrders (line 53); updateOrderStatus (line 62); listCategories (line 71); createCategory (line 80); updateCategory (line 89); deleteCategory (line 98).



## backend/src/modules/store/store.routes.js

Categories, products, stock, orders, cash settlement and recorded refunds.

Source length: 41 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/store/store.service.js

Categories, products, stock, orders, cash settlement and recorded refunds.

Source length: 709 lines.

Named operations: assertShop (line 10); listProducts (line 22); createProduct (line 59); updateProduct (line 89); placeOrder (line 173); listMyOrders (line 351); listAllOrders (line 396); updateOrderStatus (line 426); failure (line 449); categoryActor (line 591); assertCategory (line 602); listCategories (line 612); createCategory (line 623); updateCategory (line 642); deleteCategory (line 667).



## backend/src/modules/store/store.validator.js

Categories, products, stock, orders, cash settlement and recorded refunds.

Source length: 76 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/users/portrait.schema.js

Mounted account directory, creation, edits, status and personal profile.

Source length: 7 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/users/users.controller.js

Mounted account directory, creation, edits, status and personal profile.

Source length: 13 lines.

Named operations: listUsers (line 4); createUser (line 5); getUser (line 6); updateUser (line 7); updateStatus (line 8); getMyProfile (line 9); updateMyProfile (line 10).



## backend/src/modules/users/users.routes.js

Mounted account directory, creation, edits, status and personal profile.

Source length: 27 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/users/users.service.js

Mounted account directory, creation, edits, status and personal profile.

Source length: 320 lines.

Named operations: listUsers (line 10); getUserById (line 52); createUser (line 77); updateUser (line 133); updateStatus (line 198); getMyProfile (line 218); updateMyProfile (line 260).



## backend/src/modules/users/users.validator.js

Mounted account directory, creation, edits, status and personal profile.

Source length: 48 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/utils/auditedWrite.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 47 lines.

Named operations: writeAudit (line 6); auditedWrite (line 18); run (line 24).



## backend/src/utils/editVersions.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 13 lines.

Named operations: conflict (line 2); assertChildVersions (line 3).



## frontend/App.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 77 lines.

Named operations: App (line 21).



## frontend/src/admin/DaycareAdmin.web.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 7 lines.

Named operations: DaycareAdmin (line 4).



## frontend/src/api/client.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 239 lines.

Named operations: onSessionExpired (line 13); compactUserSnapshot (line 26); normalizedPath (line 52); isPublicAuthPath (line 56); isCredentialCheck401 (line 61).



## frontend/src/api/daycarePayments.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 26 lines.

Named operations: receivingAccounts (line 3); receiptRequests (line 4); createReceiptRequest (line 5); getReceiptRequest (line 6); cancelDaycareReceipt (line 7); verifyDaycareReceipt (line 8).



## frontend/src/api/parentApi.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 460 lines.

Named operations: getMyChildren (line 34); getMyChild (line 48); updateCareInstructions (line 62); updateEmergencyContacts (line 74); markProfileComplete (line 86); getChildAttendance (line 106); getChildReports (line 126); getDailyReport (line 151); getDaycareEvents (line 168); getDirectMessages (line 190); sendDirectMessage (line 196); markMessageAsRead (line 205); getCommunicationContacts (line 220); getStoreProducts (line 240); guardianRecordKey (line 266); getChildGuardians (line 268); requestPickupGuardian (line 276); getAnnouncements (line 291).

Named operations: placeStoreOrder (line 324); getMyOrders (line 329); getPaymentCapabilities (line 334); simulateDemoPayment (line 336); getGroups (line 346); updateChildProfile (line 363); getChildHealth (line 391); updateMyProfile (line 404); getMyBills (line 441); switchDaycareWorkspace (line 446).



## frontend/src/api/retry.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 56 lines.

Named operations: isRetryableWakeupError (line 11); installWakeupRetry (line 28).



## frontend/src/caregiver/CaregiverTerminal.web.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 930 lines.

Named operations: CaregiverTerminal (line 35); initSession (line 82); fetchWorkspace (line 101); handleLogin (line 122); handleSignOut (line 141); handleCheckIn (line 245); handleMarkAbsent (line 264); hasPickupShift (line 284); openPickupModal (line 291); handleCompletePickup (line 310).



## frontend/src/components/ConnectedTimelineNode.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 203 lines.

Named operations: ConnectedTimelineNode (line 23); getNodeColor (line 32).



## frontend/src/components/design/Motion.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 220 lines.

Named operations: MotionProvider (line 25); useReducedMotion (line 52); MotionView (line 54); MotionPressable (line 112); play (line 126); CaringBloom (line 145); pulse (line 153).



## frontend/src/components/design/System.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 1007 lines.

Named operations: Text (line 46); SoftBackground (line 112); CardGlow (line 188); BrandMark (line 204); IconButton (line 212); Header (line 251); Page (line 400); Card (line 525); Button (line 549); Field (line 616); Avatar (line 660); Badge (line 700); Section (line 730); MenuRow (line 756); Notice (line 794); tabsForRole (line 832); BottomNavigation (line 838).



## frontend/src/components/EmailVerificationCard.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 36 lines.

Named operations: EmailVerificationCard (line 7).



## frontend/src/components/HighlightCard.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 180 lines.

Named operations: HighlightCard (line 28); getCategoryConfig (line 35).



## frontend/src/components/LanguageSwitcher.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 143 lines.

Named operations: LanguageSwitcher (line 13).



## frontend/src/components/PillButton.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 141 lines.

Named operations: PillButton (line 28); getContainerStyle (line 41); getTextStyle (line 69).



## frontend/src/components/SafetyDisclaimer.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 108 lines.

Named operations: SafetyDisclaimer (line 17); getDisclaimerConfig (line 22).



## frontend/src/components/StatusBadge.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 73 lines.

Named operations: StatusBadge (line 14); getBadgeStyle (line 16).



## frontend/src/components/TopBar.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 180 lines.

Named operations: TopBar (line 17); getInitials (line 26).



## frontend/src/context/AuthContext.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 348 lines.

Named operations: extractErrorMessage (line 40); AuthProvider (line 70); clearAuthNotice (line 79); refreshUser (line 105); initializeAuth (line 123); login (line 194); logout (line 257); switchDaycare (line 275); enablePreview (line 312); useAuth (line 341).



## frontend/src/context/ChildContext.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 179 lines.

Named operations: ChildProvider (line 29); addToCart (line 86); removeFromCart (line 113); updateQuantity (line 117); clearCart (line 138); useChild (line 172).



## frontend/src/context/DesignContext.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 132 lines.

Named operations: DesignProvider (line 39); persist (line 71); markAnnouncementRead (line 72); saveGuardian (line 76); useDesign (line 127).



## frontend/src/context/LanguageContext.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 177 lines.

Named operations: hasExplicitStoredLocale (line 32); hydrateLocaleIfUnset (line 44); readStoredLocale (line 51); writeStoredLocale (line 63); applyLocaleSideEffects (line 73); syncLocaleToBackend (line 86); LanguageProvider (line 103); useLanguage (line 159).



## frontend/src/context/PackageFeaturesContext.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 21 lines.

Named operations: PackageFeaturesProvider (line 8); usePackageFeatures (line 20).



## frontend/src/hooks/useEmailAccount.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 30 lines.

Named operations: emailError (line 3); useEmailAccount (line 4); action (line 15); send (line 16); verify (line 20); toggle (line 24).



## frontend/src/hooks/useRealtime.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 11 lines.

Named operations: useRealtime (line 5).



## frontend/src/hooks/useRemoteResource.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 91 lines.

Named operations: relevantResource (line 6); useRemoteResource (line 21).



## frontend/src/i18n/dictionaries/am.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 1356 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/i18n/dictionaries/en.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 1354 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/i18n/helpers.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 273 lines.

Named operations: hasEthiopicScript (line 5); interpolate (line 9); getNestedString (line 20); translateWithDict (line 37); formatLocalizedDate (line 60); formatLocalizedTime (line 84); formatCurrencyETB (line 98); translateStatus (line 110); translateRelationship (line 151); translateMealType (line 178); translatePortion (line 192); translateMood (line 205); translateApiError (line 219).



## frontend/src/i18n/index.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 44 lines.

Named operations: normalizeLocale (line 13); getActiveLocale (line 20); setActiveLocale (line 24); getDictionary (line 28); tStatic (line 32).



## frontend/src/i18n/types.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 31 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/landing/amharic-sky-glyphs.ts

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 19 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/landing/AmharicSkyLetters.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 39 lines.

Named operations: AmharicSkyLetters (line 5).



## frontend/src/landing/ApplicationStatus.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 256 lines.

Named operations: ApplicationStatus (line 12); check (line 22).



## frontend/src/landing/AppShowcase.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 29 lines.

Named operations: AppShowcase (line 6).



## frontend/src/landing/ContactAdminModal.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 481 lines.

Named operations: supportCategoryOptions (line 29); defaultSubjectFor (line 40); ContactAdminForm (line 57); handleSubmit (line 88); ContactAdminModal (line 377); onKeyDown (line 392).



## frontend/src/landing/ContactAdminPage.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 83 lines.

Named operations: ContactAdminPage (line 10).



## frontend/src/landing/DownloadPage.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 204 lines.

Named operations: formatApkSize (line 8); DownloadPage (line 13).



## frontend/src/landing/EnrollmentCheckout.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 396 lines.

Named operations: EnrollmentCheckout (line 28); beforeUnload (line 74); preventRouteChange (line 75); preventNavigation (line 76); validateForm (line 89); persistDraft (line 113); handleContinueToPayment (line 120); finalizeRegistration (line 133).



## frontend/src/landing/HeroAtmosphere.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 143 lines.

Named operations: Cloud (line 7); HeroAtmosphere (line 20); onVisibility (line 34).



## frontend/src/landing/LandingExperience.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 118 lines.

Named operations: FeatureExplorer (line 7); onTabKey (line 20); DayRoadmap (line 52); AudienceCarousel (line 79); move (line 92); PhotoStory (line 104); LandingExperience (line 115).



## frontend/src/landing/LandingFooter.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 27 lines.

Named operations: LandingFooter (line 8).



## frontend/src/landing/LandingPage.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 218 lines.

Named operations: NurseryBackdrop (line 15); LandingPage (line 27); alignSection (line 37); update (line 51); schedule (line 56); navigateTo (line 69); openPricing (line 73).



## frontend/src/landing/LottieVerified.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 198 lines.

Named operations: LottieVerified (line 8).



## frontend/src/landing/paymentSession.ts

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 5 lines.

Named operations: canCancelPaymentSession (line 2).



## frontend/src/landing/PricingJourney.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 47 lines.

Named operations: PricingJourney (line 7).



## frontend/src/landing/PricingPage.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 203 lines.

Named operations: amount (line 29); birr (line 35); PlanArtwork (line 39); PricingPage (line 49).



## frontend/src/landing/PublicNavMenu.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 32 lines.

Named operations: PublicNavMenu (line 7).



## frontend/src/landing/SubscriptionPayment.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 849 lines.

Named operations: clearApplicationPayment (line 34); SubscriptionPayment (line 41); computeSeconds (line 153); onKeyDown (line 184); save (line 196); copyToClipboard (line 201); start (line 215); refresh (line 261); restart (line 290); cancelSession (line 325).



## frontend/src/landing/subscriptionRecovery.ts

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 15 lines.

Named operations: consumeSubscriptionRecovery (line 2).



## frontend/src/mobile/MobileShell.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 37 lines.

Named operations: MobileShell (line 14).



## frontend/src/navigation/MainTabNavigator.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 60 lines.

Named operations: MainTabNavigator (line 23).



## frontend/src/navigation/RootNavigator.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 200 lines.

Named operations: RootNavigator (line 91); routeNotification (line 95).



## frontend/src/navigation/types.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 3 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/notifications/notificationService.native.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 367 lines.

Named operations: resolvedProjectId (line 33); ensureChannels (line 42); permission (line 53); run (line 55); getNotificationStatus (line 74); requestNotificationPermissionsOnLaunch (line 98); setupNotifications (line 106); register (line 120); unregisterNotifications (line 158); subscribeNotificationResponses (line 181); notifyIncomingMessage (line 189); seenBillingKeys (line 217); markBillingKeySeen (line 227); notifyBillingEvent (line 240); syncBillingNotifications (line 271); notifyChildActivity (line 295); reminderId (line 334); scheduleEventReminder (line 338).

Named operations: cancelEventReminder (line 358); clearAccountReminders (line 362).



## frontend/src/notifications/notificationService.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 33 lines.

Named operations: getNotificationStatus (line 13); requestNotificationPermissionsOnLaunch (line 16); setupNotifications (line 17); unregisterNotifications (line 18); subscribeNotificationResponses (line 19); notifyIncomingMessage (line 20); notifyChildActivity (line 21); notifyBillingEvent (line 26); syncBillingNotifications (line 27); scheduleEventReminder (line 28); cancelEventReminder (line 31); clearAccountReminders (line 32).



## frontend/src/portal/AccountSecurity.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 154 lines.

Named operations: AccountSecurity (line 16); handleSubmit (line 37).



## frontend/src/portal/api.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 368 lines.

Named operations: currentPath (line 7); apiError (line 358).



## frontend/src/portal/ApplicationStatus.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 92 lines.

Named operations: ApplicationStatus (line 8); check (line 17); statusText (line 32).



## frontend/src/portal/auditUtils.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 221 lines.

Named operations: formatTargetEntity (line 9); formatAuditAction (line 63); formatAuditDetails (line 72).



## frontend/src/portal/BiometricModals.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 952 lines.

Named operations: resolveUserName (line 52); BiometricScanVisualizer (line 55); BiometricStatusBadge (line 316); handleConnect (line 343); BiometricPickupModal (line 408); BiometricEnrollModal (line 432); handleConfirmReenrollDelete (line 547); handleStartEnroll (line 593); handleConnect (line 693); clearOccupiedSlot (line 704); scanExisting (line 736); linkExisting (line 766).



## frontend/src/portal/CaregiverPages.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 455 lines.

Named operations: CaregiverPage (line 9); submitReport (line 34); send (line 51).



## frontend/src/portal/ChatInbox.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 218 lines.

Named operations: initials (line 9); roleLabel (line 10); timeLabel (line 12); dayLabel (line 13); ChatInbox (line 15); load (line 44); openConversation (line 97); updateDraft (line 114); send (line 124).



## frontend/src/portal/chatThreads.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 51 lines.

Named operations: buildChatConversations (line 18).



## frontend/src/portal/ClearSlotsPage.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 603 lines.

Named operations: ClearSlotsPage (line 19); handleConnect (line 79); handleRefreshHardware (line 102); handleScanCheck (line 118); clearHardwareSlot (line 153); revokeDbOnly (line 216); clearUnlinkedSlots (line 241); resetAllTestSlots (line 278).



## frontend/src/portal/CommunicationWorkspace.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 53 lines.

Named operations: matches (line 7); CommunicationWorkspace (line 9).



## frontend/src/portal/DailyReportComposer.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 652 lines.

Named operations: defaultWebMeals (line 20); defaultWebActivities (line 26); DailyReportPhotoGallery (line 31); DailyReportComposer (line 82); setChild (line 111); trackProcessing (line 131); resetForm (line 137); handleSubmit (line 148).



## frontend/src/portal/DashboardAttention.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 98 lines.

Named operations: DashboardAttention (line 16).



## frontend/src/portal/DaycareFinances.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 1038 lines.

Named operations: escapeHtml (line 10); formatPaymentMethodLabel (line 19); buildCareReceiptHtml (line 40); printCareReceiptDocument (line 196); DaycareFinances (line 273); loadData (line 314); handleSearch (line 339); handleGenerate (line 344); openPayModal (line 369); handleRecordPayment (line 379); openInvoiceBreakdown (line 403).



## frontend/src/portal/DaycarePaymentManagement.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 128 lines.

Named operations: getBanks (line 9); emptyBanks (line 14); emptyReview (line 15); DaycarePaymentManagement (line 18); loadSettings (line 40); loadRequests (line 41); action (line 58); update (line 59); select (line 60); decide (line 61).



## frontend/src/portal/DaycareProfilePage.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 510 lines.

Named operations: getInitials (line 70); FormField (line 81); DaycareProfilePage (line 101).



## frontend/src/portal/DeskPages.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 391 lines.

Named operations: DeskPage (line 26); close (line 113); checkIn (line 118).



## frontend/src/portal/EmailAccess.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 83 lines.

Named operations: EmailAccess (line 17); perform (line 30); send (line 31); verify (line 35); EmailSettings (line 64).



## frontend/src/portal/fingerprintPresentation.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 111 lines.

Named operations: isFingerprintNotRecognized (line 1); fingerprintFailureMessage (line 11); pickupRequestError (line 61); unresolvedPickupSlot (line 73).



## frontend/src/portal/FrontDeskWorkspace.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 64 lines.

Named operations: FrontDeskWorkspace (line 8).



## frontend/src/portal/imageUpload.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 52 lines.

Named operations: prepareImageUpload (line 7); readErr (line 22).



## frontend/src/portal/MessageOversight.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 52 lines.

Named operations: MessageOversight (line 7).



## frontend/src/portal/model.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 480 lines.

Named operations: emptyDataset (line 35); today (line 36); dayOf (line 43); addDays (line 44); money (line 48); label (line 50); initials (line 58); localDay (line 64); localTime (line 73); attendanceStatus (line 81); metrics (line 89); count (line 99); dutyState (line 117); allowedDuty (line 124); dutyError (line 139); exportCsv (line 168); cell (line 169); makePreview (line 177).

Named operations: allowedAttendance (line 468); allowedPickup (line 475).



## frontend/src/portal/OrderHistory.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 52 lines.

Named operations: OrderHistory (line 9).



## frontend/src/portal/PackageCards.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 69 lines.

Named operations: PackageCards (line 6).



## frontend/src/portal/pages.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 2183 lines.

Named operations: find (line 39); userName (line 41); childName (line 42); groupName (line 44); search (line 45); Stat (line 49); CareAlertsCell (line 83); Overview (line 117); Analytics (line 558); Caregivers (line 744); Children (line 903); Groups (line 1098); Duties (line 1181); Attendance (line 1251); Reports (line 1449); Monitoring (line 1537); DaycareSettings (line 2003).



## frontend/src/portal/PickupVerification.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 277 lines.

Named operations: PickupVerification (line 24); run (line 103); scan (line 128); complete (line 194); switchMode (line 202); PickupPortrait (line 268).



## frontend/src/portal/PlusAnalytics.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 119 lines.

Named operations: localDay (line 17); shiftDay (line 18); reportPreset (line 19); attendanceRows (line 26); reportMoney (line 27); timestamp (line 28); escapeHtml (line 29); printableAnalytics (line 30); table (line 32); comparison (line 47); PlusAnalytics (line 49); download (line 62); print (line 66).



## frontend/src/portal/PlusBillingAutomation.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 81 lines.

Named operations: money (line 15); time (line 16); PlusBillingAutomation (line 18); loadHistory (line 28); update (line 30); body (line 31); action (line 32); check (line 33); save (line 34); run (line 35); number (line 46).



## frontend/src/portal/PlusStaffScheduling.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 90 lines.

Named operations: getWeekdays (line 13); localDay (line 14); plusDays (line 15); nextMonday (line 16); stamp (line 17); key (line 18); PlusStaffScheduling (line 20); load (line 33); perform (line 36); clearPreview (line 37); previewSchedule (line 38); publishSchedule (line 39); staffName (line 40); staffSelect (line 45).



## frontend/src/portal/Portal.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 4 lines.

Named operations: Portal (line 1).



## frontend/src/portal/Portal.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 1907 lines.

Named operations: num (line 130); options (line 131); Brand (line 133); Portal (line 161); refreshSubscription (line 216); go (line 307); change (line 318); refresh (line 367); syncPortal (line 438); submitLogin (line 453); login (line 485); signOut (line 493); open (line 504); close (line 521); mutate (line 524); upsert (line 555); save (line 563); download (line 1345).



## frontend/src/portal/PortalCharts.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 719 lines.

Named operations: areaFill (line 56); sharedPlugins (line 68); sharedScales (line 114); buildLineOptions (line 142); buildBarOptions (line 158); ModeToggle (line 174); MetricStat (line 205); ChartView (line 222); AttendanceChart (line 261); tooltipBreakdown (line 346); CenterOverviewChart (line 388).



## frontend/src/portal/portalChartsModel.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 248 lines.

Named operations: normalizeDay (line 63); buildDayWindow (line 73); buildEnrollmentGrowthSeries (line 97); buildAttendanceSeries (line 176); buildReportsSeries (line 215).



## frontend/src/portal/PortalFormPage.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 774 lines.

Named operations: calcAgeDetailed (line 11); DaycareTermsPanel (line 43); FamilyEnrollmentPage (line 105); trackUpload (line 126); handleChange (line 181); handleGroupSelect (line 185); submitFamily (line 206); handleSubmit (line 239); AssignCaregiverPage (line 416); handleGroupSelect (line 424); toggleChild (line 435); AssignChildPage (line 478); AssignGroupCaregiverPage (line 499); PortalFormPage (line 521); options (line 540); field (line 541).



## frontend/src/portal/PortalGate.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 5 lines.

Named operations: PortalGate (line 2).



## frontend/src/portal/PortalGate.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 173 lines.

Named operations: GateContent (line 20); change (line 25); GateForbiddenPreview (line 91); registerWebFonts (line 97); PortalGate (line 125); synchronizeAccount (line 131).



## frontend/src/portal/previewPolicy.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 11 lines.

Named operations: isPortalPreviewPath (line 2); assertLivePortalRequest (line 6).



## frontend/src/portal/ProfileDetailPage.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 754 lines.

Named operations: parseProfileFragment (line 12); FormField (line 19); PortraitHeader (line 29); ProfileDetailPage (line 79).



## frontend/src/portal/ReceiptReference.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 59 lines.

Named operations: ReceiptReference (line 5); read (line 9).



## frontend/src/portal/SetupChecklist.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 145 lines.

Named operations: getSetupSteps (line 16); SetupChecklist (line 85).



## frontend/src/portal/StaffWeekCalendar.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 47 lines.

Named operations: shiftCalendarDay (line 7); mondayOf (line 8); dateLabel (line 9); timeLabel (line 10); dutiesOnDay (line 11); StaffWeekCalendar (line 17).



## frontend/src/portal/styles.d.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 7 lines.

Named operations: createPortal (line 5).



## frontend/src/portal/subscriptions.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 104 lines.

Named operations: cycleLabel (line 3); offerPrice (line 7); priceLabel (line 8); dateLabel (line 9); shouldEmbedStaffScheduling (line 21); adminNavigationForFeatures (line 26); subscriptionDisplayState (line 38); packageBenefits (line 53); packageComparisonValue (line 73); featureKeyLabel (line 91); packageTierSummary (line 94).



## frontend/src/portal/SubscriptionViews.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 1079 lines.

Named operations: History (line 13); ScheduledPackageSummary (line 19); renewalResultNotice (line 34); Summary (line 41); escapeHtml (line 85); buildDaycareReportHtml (line 94); printDaycareRecords (line 208); SubscriptionNotice (line 247); DaycareSubscription (line 308); load (line 324); saveIntent (line 349); create (line 350); check (line 351); apply (line 364); restart (line 365); handleExportData (line 387); handleCancelSubscription (line 427); handleResumeSubscription (line 453).

Named operations: cancelIntent (line 480); PackageEditor (line 607); submit (line 612); PaymentReview (line 641); load (line 661); open (line 676); perform (line 686); providerLabel (line 697); PaymentSettings (line 962); save (line 969); change (line 976); ManageSubscription (line 989); submit (line 1007); OperatorSubscriptions (line 1060); loadOffers (line 1071); refreshSubscription (line 1074).



## frontend/src/portal/SuperAdmin.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 2789 lines.

Named operations: SuperAdmin (line 104); loadUserDirectory (line 153); clearSubViews (line 213); openApproveFor (line 224); navigateTo (line 238); showToast (line 243); checkSession (line 254); loadAllPlatformData (line 275); onVisible (line 319); handleLogin (line 337); handleLogout (line 361); handleSaveBroadcast (line 373); handleApproveConfirm (line 398); handleRejectConfirm (line 426); handleToggleSuspend (line 443); calculateDaysLeft (line 469); formatUptime (line 476); getInitials (line 485).

Named operations: isExpiringOrOverdue (line 495); toApplicationRecord (line 525).



## frontend/src/portal/SuperAdminMessages.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 502 lines.

Named operations: SuperAdminMessages (line 59); loadMessages (line 95); startEdit (line 129); handleSave (line 136).



## frontend/src/portal/SuperAdminRevenue.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 580 lines.

Named operations: providerLabel (line 82); cycleLabel (line 91); kindLabel (line 97); csvCell (line 104); SuperAdminRevenue (line 109); exportCsv (line 147).



## frontend/src/portal/SurfaceBoundary.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 18 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/portal/SurfaceRecovery.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 53 lines.

Named operations: recoveryWorkspace (line 8); SurfaceRecovery (line 15).



## frontend/src/portal/ui.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 921 lines.

Named operations: Icon (line 56); Button (line 73); PasswordInput (line 107); Badge (line 174); Person (line 216); Card (line 231); Empty (line 255); Table (line 276); Modal (line 385); close (line 400); openDataUrlSafe (line 452); ImageDropzone (line 482); processFile (line 518); handleDrop (line 535); handlePaste (line 545); RecordForm (line 748); trackProcessing (line 769); change (line 774).

Named operations: downloadRecords (line 894); formatCell (line 898).



## frontend/src/portal/VeritasReceiptDetails.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 111 lines.

Named operations: VeritasReceiptDetails (line 43).



## frontend/src/portal/WebMotion.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 45 lines.

Named operations: WebMotionProvider (line 9); PageTransition (line 19).



## frontend/src/portal/workspaceRoutes.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 12 lines.

Named operations: workspaceRouteFailure (line 1).



## frontend/src/screens/ai/AIGuideScreen.tsx

User-facing screen/support implementation for ai. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 586 lines.

Named operations: AIGuideScreen (line 49); mapHistoryToMessages (line 83); startNewChat (line 169); handleDeleteSession (line 180); ask (line 192).



## frontend/src/screens/attendance/AttendanceHistoryScreen.tsx

User-facing screen/support implementation for attendance. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 398 lines.

Named operations: AttendanceHistoryScreen (line 33); formatDate (line 78); formatTime (line 81); getEventBadge (line 83); getEventIcon (line 96).



## frontend/src/screens/auth/ChildProfileWizardScreen.tsx

User-facing screen/support implementation for auth. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 2103 lines.

Named operations: uid (line 116); ageFromDOB (line 118); Chip (line 148); InlineField (line 173); StepIndicator (line 216); StepHeader (line 280); StepChildInfo (line 319); StepAllergies (line 888); isSelected (line 900); toggleAllergen (line 904); addCustomAllergy (line 917); setNoAllergies (line 929); allergenDisplayText (line 941); StepMedical (line 1296); addMed (line 1308); StepEmergency (line 1440); addContact (line 1443); removeContact (line 1451).

Named operations: updateContact (line 1455); StepCareNotes (line 1539); ChildProfileWizardScreen (line 1600); scrollTop (line 1684); validateStep (line 1687); handleNext (line 1708); handleBack (line 1720); handleFinish (line 1726); renderStep (line 1817).



## frontend/src/screens/auth/ForgotPasswordScreen.tsx

User-facing screen/support implementation for auth. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 124 lines.

Named operations: ForgotPasswordScreen (line 17); submit (line 27).



## frontend/src/screens/auth/LoginScreen.tsx

User-facing screen/support implementation for auth. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 244 lines.

Named operations: LoginScreen (line 26); handleSignIn (line 36); RegisterScreen (line 222).



## frontend/src/screens/auth/OnboardingScreen.tsx

User-facing screen/support implementation for auth. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 151 lines.

Named operations: OnboardingScreen (line 10).



## frontend/src/screens/auth/OTPScreen.tsx

User-facing screen/support implementation for auth. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 235 lines.

Named operations: OTPScreen (line 14); handleResetPassword (line 30).



## frontend/src/screens/auth/SplashScreen.tsx

User-facing screen/support implementation for auth. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 100 lines.

Named operations: SplashScreen (line 10).



## frontend/src/screens/calendar/CalendarScreen.tsx

User-facing screen/support implementation for calendar. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 251 lines.

Named operations: CalendarScreen (line 23); change (line 45).



## frontend/src/screens/calendar/EventDetailScreen.tsx

User-facing screen/support implementation for calendar. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 144 lines.

Named operations: EventDetailScreen (line 26).



## frontend/src/screens/finances/BillingReminderPreferences.tsx

User-facing screen/support implementation for finances. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 98 lines.

Named operations: BillingReminderPreferences (line 10); save (line 46).



## frontend/src/screens/finances/ParentBillsScreen.tsx

User-facing screen/support implementation for finances. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 381 lines.

Named operations: ParentBillsScreen (line 25).



## frontend/src/screens/health/HealthNoticesScreen.tsx

User-facing screen/support implementation for health. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 328 lines.

Named operations: HealthNoticesScreen (line 33); formatDateTime (line 81); getSeverityTone (line 84).



## frontend/src/screens/home/HomeScreen.tsx

User-facing screen/support implementation for home. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 937 lines.

Named operations: HomeScreen (line 66); formatAge (line 79); formatEventTime (line 110); localDay (line 125); report (line 221); HomeDaycareSwitcher (line 824); handleSelect (line 841).



## frontend/src/screens/messages/AnnouncementDetailScreen.tsx

User-facing screen/support implementation for messages. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 67 lines.

Named operations: AnnouncementDetailScreen (line 15).



## frontend/src/screens/messages/CaregiverChatScreen.tsx

User-facing screen/support implementation for messages. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 351 lines.

Named operations: CaregiverChatScreen (line 30); changeInput (line 122); handleSend (line 135); formatMessageTime (line 162).



## frontend/src/screens/messages/MessagesScreen.tsx

User-facing screen/support implementation for messages. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 286 lines.

Named operations: MessagesScreen (line 40); formatTime (line 100).



## frontend/src/screens/payments/ReceiptPaymentCard.tsx

User-facing screen/support implementation for payments. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 248 lines.

Named operations: failure (line 10); requestKey (line 19); amount (line 20); ReceiptPaymentCard (line 23); calc (line 59); cancelSession (line 68); action (line 90); chooseScreenshot (line 111).



## frontend/src/screens/profile/AccountScreens.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 750 lines.

Named operations: OrdersScreen (line 35); paymentDisplayLabel (line 63); getStatusTone (line 74); formatStatus (line 91); NotificationsScreen (line 344); SecurityScreen (line 609); save (line 622).



## frontend/src/screens/profile/AddGuardianScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 141 lines.

Named operations: AddGuardianScreen (line 23); save (line 37).



## frontend/src/screens/profile/AuthorizedGuardiansScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 167 lines.

Named operations: AuthorizedGuardiansScreen (line 23).



## frontend/src/screens/profile/ChildProfileScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 361 lines.

Named operations: ChildProfileScreen (line 32); formatAge (line 64).



## frontend/src/screens/profile/GuardianDetailsScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 130 lines.

Named operations: GuardianDetailsScreen (line 23).



## frontend/src/screens/profile/HelpSupportScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 14 lines.

Named operations: HelpSupportScreen (line 5).



## frontend/src/screens/profile/NativeDailyReport.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 760 lines.

Named operations: label (line 26); emptyMeal (line 27); defaultMeals (line 33); emptyActivity (line 38); defaultActivities (line 47); pickReportImage (line 51); OptionalPhotoPicker (line 67); Choices (line 117); NativeDailyReportScreen (line 145); reset (line 172); save (line 185); NativeReportHistory (line 573); StaffReportDetailScreen (line 640).



## frontend/src/screens/profile/ParentProfileScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 234 lines.

Named operations: ParentProfileScreen (line 28); handleSave (line 45); handleExportData (line 76).



## frontend/src/screens/profile/PickupVerificationScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 177 lines.

Named operations: PickupVerificationScreen (line 26).



## frontend/src/screens/profile/ProfileScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 422 lines.

Named operations: ProfileScreen (line 41); handleEnablePush (line 72).



## frontend/src/screens/profile/reportDraft.ts

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 99 lines.

Named operations: reportToday (line 23); reportPayload (line 30).



## frontend/src/screens/profile/StaffScreens.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 437 lines.

Named operations: useAssigned (line 29); StaffHomeScreen (line 38); StaffReportsScreen (line 249); StaffHistory (line 270); StaffComposeScreen (line 279); StaffHealthComposeScreen (line 286); StaffAccountScreen (line 404).



## frontend/src/screens/profile/WorkspaceScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 51 lines.

Named operations: WorkspaceScreen (line 10).



## frontend/src/screens/reports/data.ts

User-facing screen/support implementation for reports. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 223 lines.

Named operations: filterReports (line 211).



## frontend/src/screens/reports/FullDailyReportScreen.tsx

User-facing screen/support implementation for reports. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 530 lines.

Named operations: FullDailyReportScreen (line 42); formatDate (line 71).



## frontend/src/screens/reports/ReportsHistoryScreen.tsx

User-facing screen/support implementation for reports. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 241 lines.

Named operations: ReportsHistoryScreen (line 26); formatDate (line 53).



## frontend/src/screens/reports/ReportsScreen.tsx

User-facing screen/support implementation for reports. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 281 lines.

Named operations: ReportsScreen (line 24); formatDate (line 103).



## frontend/src/screens/store/catalog.ts

User-facing screen/support implementation for store. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 5 lines.

Named operations: formatMoney (line 3).



## frontend/src/screens/store/CheckoutScreen.tsx

User-facing screen/support implementation for store. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 608 lines.

Named operations: CheckoutScreenContent (line 37); chooseScreenshot (line 95); handlePlaceOrder (line 116); CheckoutScreen (line 605).



## frontend/src/screens/store/DaycareStoreScreen.tsx

User-facing screen/support implementation for store. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 310 lines.

Named operations: formatMoney (line 30); DaycareStoreScreenContent (line 33); inCart (line 45); DaycareStoreScreen (line 309).



## frontend/src/screens/store/OrderConfirmationScreen.tsx

User-facing screen/support implementation for store. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 203 lines.

Named operations: OrderConfirmationScreen (line 22).



## frontend/src/screens/store/PaymentVerificationScreen.tsx

User-facing screen/support implementation for store. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 56 lines.

Named operations: PaymentVerificationScreen (line 8); pay (line 16).



## frontend/src/screens/store/ProductThumbnail.tsx

User-facing screen/support implementation for store. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 60 lines.

Named operations: ProductThumbnail (line 5).



## frontend/src/screens/store/ShopAccess.tsx

User-facing screen/support implementation for store. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 13 lines.

Named operations: ShopAccess (line 5).



## frontend/src/screens/store/ShoppingCartScreen.tsx

User-facing screen/support implementation for store. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 143 lines.

Named operations: ShoppingCartScreenContent (line 21); ShoppingCartScreen (line 142).



## frontend/src/services/aiService.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 37 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/services/authService.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 82 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/services/biometricSerial.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 606 lines.

Named operations: serialMsg (line 10); nextAvailableSlot (line 31).



## frontend/src/services/childrenService.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 110 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/services/eventsService.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 49 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/services/messagesService.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 64 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/services/realtime.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 157 lines.

Named operations: realtimeUrl (line 31); url (line 41); publish (line 45); connect (line 49); schedule (line 110); subscribeRealtime (line 116); sendTyping (line 152).



## frontend/src/services/reportsService.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 82 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/services/storeService.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 23 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/super-admin/SuperAdmin.web.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 7 lines.

Named operations: SuperAdmin (line 4).



## frontend/src/theme/assets.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 14 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/theme/logoArtwork.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 2 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/theme/tokens.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 147 lines.

Named operations: getFontFamily (line 69).



## frontend/src/types/daycarePayments.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 32 lines.

Named operations: receiptStatusLabel (line 20); paymentProvenanceLabel (line 26).



## frontend/src/types/index.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 311 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/types/svg.d.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 6 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/utils/backendWakeup.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 70 lines.

Named operations: resolveHealthUrl (line 10); pingBackendWakeup (line 15); initFrontendBackendWakeup (line 32); handleVisibility (line 43).



## frontend/src/utils/billingDates.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 13 lines.

Named operations: addisCalendarDay (line 1); invoiceIsOverdue (line 8).



## frontend/src/utils/cart.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 14 lines.

Named operations: clampQuantity (line 2).



## frontend/src/utils/contact.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 19 lines.

Named operations: contactError (line 3).



## frontend/src/utils/host.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 109 lines.

Named operations: getDevServerHost (line 14); getApiBaseUrl (line 59); getWebPortalUrl (line 94).



## frontend/src/utils/password.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 40 lines.

Named operations: utf8ByteLength (line 3); validatePasswordChange (line 15).



## frontend/src/utils/pickup.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 16 lines.

Named operations: pickupSteps (line 3).



## hardware/arduino-fingerprint/ankelba_fingerprint/ankelba_fingerprint.ino

Arduino device-side source. See chapter 12; physical behavior requires hardware verification.

Source length: 180 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



# Appendix E. Tests and operational scripts

Test names below are source declarations, not newly executed results. Dynamically generated/nested cases can make a test runner report a different total. Test helpers, UI fixtures, seeds and maintenance scripts are listed too, because they explain development and operational behavior. Do not execute destructive maintenance, seed or database scripts against production merely because they appear in this index.

## backend/scripts/account-recovery.test.cjs

- account recovery uses encrypted local delivery and independent tenant credentials — line 83.



## backend/scripts/ai-privacy.test.cjs

- AI external context honors consent and excludes child/classroom identifiers — line 4.



## backend/scripts/ai-provider-reliability.test.cjs

- invalid primary model is quarantined while fallback succeeds and next request skips it — line 18.

- rate limit respects cooldown without retrying or fanning out; recovers after cooldown — line 32.

- auth rejection stops all attempts and changing credentials resets the circuit — line 49.

- malformed JSON, empty content and truncated responses never become successful guidance — line 66.

- timeout budget bounds all attempts and concurrent callers cannot flood the provider — line 94.



## backend/scripts/ai-sessions.test.cjs

- AI saved sessions persist threads, feed multi-turn context, enforce parent isolation, and support deletion — line 6.



## backend/scripts/auth-rate-limit.test.cjs

- production credential throttling does not count or block authenticated session checks and logout — line 5.



## backend/scripts/auth-security.test.cjs

- preview fails closed for missing, malformed or unselected encryption keys — line 11.

- reset links use an exact trusted origin with no path, query, fragment or credentials — line 22.

- key rotation decrypts existing ciphertext only while its old key is retained — line 32.

- authenticated encryption rejects altered principals, purposes and noncanonical envelopes — line 46.

- local inbox rejects unsafe environments and accepts only explicit metadata or message commands — line 60.



## backend/scripts/auth-test-inbox.cjs

Operational/helper script. File topic: auth test inbox. Inspect its input/environment and target selection before execution.

Named operations: parseArguments (line 5); assertLocalPreview (line 14); main (line 23).



## backend/scripts/backup-restore.test.cjs

- CLI binaries pg_dump and pg_restore are discoverable — line 13.

- database backup, isolated restoration, and multi-tenant reconciliation pass completely — line 20.



## backend/scripts/biometric-device-integration.test.cjs

- Biometric device management: slots, R307S enrollment, and pickup identification — line 23.



## backend/scripts/biometric-multidaycare-reset.test.cjs

- Multi-daycare shared sensor slot linking and guardian biometric revocation — line 24.



## backend/scripts/biometric-security.test.cjs

- enrollment accepts slot metadata but rejects raw reference data and invalid identifiers — line 9.

- scanner lookup is rate limited independently per authenticated staff account — line 23.



## backend/scripts/bootstrap-platform-owner.cjs

Operational/helper script. File topic: bootstrap platform owner. Inspect its input/environment and target selection before execution.

Named operations: parseArguments (line 8); main (line 21).



## backend/scripts/cleanup-interrupted-ui-fixture.cjs

Operational/helper script. File topic: cleanup interrupted ui fixture. Inspect its input/environment and target selection before execution.

Named operations: run (line 7).



## backend/scripts/daycare-auth-app.test.cjs

- application wiring enforces single unified authentication and ignores retired preview toggle — line 113.



## backend/scripts/daycare-auth-config.test.cjs

- preview remains off without an explicit opt-in — line 8.

- only explicit development and test environments may enable the preview — line 17.

- session lifetime accepts only bounded integer seconds — line 30.

- preview origins are canonical exact origins with no wildcard or URL credentials — line 38.



## backend/scripts/daycare-auth-races.test.cjs

- login and deactivation serialize so a new session cannot escape revocation — line 80.

- login waiting behind deactivation cannot issue a session after the account is disabled — line 102.

- login audit failure rolls back its session and returns no database details — line 121.

- missing preview storage fails safely without issuing a legacy session — line 140.



## backend/scripts/daycare-auth.test.cjs

- authentication database guard refuses application, maintenance and unowned database names — line 101.

- authentication preview defaults off and rejects unsafe activation or origin configuration — line 108.

- daycare authentication and provisioning isolate accounts and revoke access — line 123.



## backend/scripts/daycare-deletion.test.cjs

- operator deletion retains history, denies tenant actors and prevents resurrection — line 9.



## backend/scripts/daycare-export-data.test.cjs

- Daycare exportData returns full archive with valid schema columns — line 8.



## backend/scripts/daycare-lifecycle-qa.test.cjs

- SaaS exact paid-through boundary preserves care and existing debt resolution without inventing renewal — line 7.

- care invoice overdue state follows Addis Ababa dates, not the connection timezone, and is read-only — line 30.



## backend/scripts/daycare-receipt-extractor.test.cjs

- CBE reads the complete official QR link, including an embedded legacy suffix — line 8.

- CBE QR pointing to a different domain and invalid image data produce no proof — line 17.

- Telebirr transaction reference is read by local OCR from a JPEG screenshot — line 24.

- OCR prioritizes labelled references and leaves ambiguous receipts for manual entry — line 37.

- Abyssinia uses an explicitly labelled or entered suffix, never an unrelated number — line 44.



## backend/scripts/daycare-receipts-independent-qa.test.cjs

- new physical cash receipts preserve cash provenance and cannot impersonate bank evidence — line 23.

- concurrent first receiving settings saves preserve one reviewed version instead of silently overwriting — line 44.

- Standard existing care fees use captured daycare receiver and invoice timing; local SaaS test mode cannot weaken receipt checks — line 55.

- a concurrent cash balance change preserves confirmed bank money for reconciliation without double settlement or intra-tenant claim reuse — line 82.



## backend/scripts/daycare-receipts-ledger-qa.test.cjs

- shared-ledger migration preserves legacy manual provenance and hides cross-purpose claims from runtime roles — line 36.

- shared-ledger migration refuses cross-purpose historical reuse and rolls back without rewriting payment evidence — line 63.



## backend/scripts/daycare-receipts-service.test.cjs

- daycare receipts use strict evidence, preserve money through races and share permanent claims — line 8.



## backend/scripts/daycare-users-unit.test.cjs

- failed user transaction discards a connection when rollback also fails — line 23.

- successful user transaction commits and releases a reusable connection — line 35.

- failed user transaction preserves the work error after successful rollback — line 49.

- failed commit discards the connection when its cleanup rollback fails — line 60.



## backend/scripts/deploy-neon.cjs

Operational/helper script. File topic: deploy neon. Inspect its input/environment and target selection before execution.

Named operations: main (line 19).



## backend/scripts/deployment-database.test.cjs

- fresh production migrations create required roles without a default admin password — line 6.

- provisionSuperAdmin inserts an initial active super_admin once and skips duplicates — line 21.



## backend/scripts/deployment.test.cjs

- addon URL credentials are never used for tenant/control runtime pools — line 11.

- split local database settings remain supported — line 27.

- website deep links work while missing API/assets stay 404 — line 34.

- package start script uses production bootstrap when NODE_ENV=production — line 58.

- production CORS allows same-origin web assets/API and rejects foreign API origins with 403 — line 66.

- Android APK download streams with attachment, no-transform, and Range support — line 136.



## backend/scripts/email-delivery.test.cjs

- SMTP requires TLS, uses server sender, and rejects unaccepted mail — line 11.

- Email codes, transactional events, recipient authorization, retries and restricted roles — line 19.



## backend/scripts/endpoint-authorization.test.cjs

- every mounted legacy API route rejects missing/invalid sessions and forbidden roles — line 11.



## backend/scripts/essential-security.test.cjs

- essential security with separate restricted PostgreSQL logins — line 12.



## backend/scripts/family-registration-portrait.test.cjs

- registration retains parent portraits and the selected care fee through validation — line 11.

- family portrait persists, enrollment uses the saved guardian, and failed registration rolls back — line 27.



## backend/scripts/financial-authorization.test.cjs

- private invoices require child-linked parents and cannot cross daycare/database boundaries — line 4.



## backend/scripts/foundation.test.cjs

- database guard rejects application, maintenance and unowned targets — line 198.

- historical chain without the repair reproduces the original clean-install failure — line 207.

- fresh standard setup installs onboarding and scoped security storage without manual preparation — line 219.

- upgrade and rollback preserve all legacy rows, credentials, ownership and migration history — line 407.

- repair and security storage preserve an existing 016 database and append only new history — line 431.

- repair fills a missing onboarding column and its targeted rollback retains the values — line 452.

- incompatible legacy onboarding columns stop the repair without rewriting data — line 473.

- normalized-email conflicts stop upgrades atomically without rewriting accounts — line 497.



## backend/scripts/health-realtime-notification.test.cjs

Operational/helper script. File topic: health realtime notification.test. Inspect its input/environment and target selection before execution.



## backend/scripts/helpers/auth-app-worker.cjs

Operational/helper script. File topic: auth app worker. Inspect its input/environment and target selection before execution.

Named operations: shutdown (line 18).



## backend/scripts/helpers/auth-security-fixtures.cjs

Operational/helper script. File topic: auth security fixtures. Inspect its input/environment and target selection before execution.

Named operations: securityConfig (line 11); finishMfa (line 17).



## backend/scripts/helpers/auth-test-database.cjs

Operational/helper script. File topic: auth test database. Inspect its input/environment and target selection before execution.

Named operations: assertTestDatabaseName (line 39); assertTestConnection (line 46); withIsolatedDatabase (line 52); withOperationalDatabase (line 96); withCurrentDatabase (line 97).



## backend/scripts/helpers/strict-test-environment.cjs

Operational/helper script. File topic: strict test environment. Inspect its input/environment and target selection before execution.



## backend/scripts/legacy-auth-inbox.cjs

Operational/helper script. File topic: legacy auth inbox. Inspect its input/environment and target selection before execution.

Named operations: main (line 6).



## backend/scripts/mfa-auth.test.cjs

- TOTP follows RFC 6238 SHA1 vectors with six digits and accepts delta zero — line 82.

- MFA encryption authenticates the factor, principal, tenant, purpose, key and ciphertext — line 98.

- MFA enrollment, challenges, proof limits and sessions use isolated databases — line 118.



## backend/scripts/multi-daycare-parent-isolation.test.cjs

- multi-daycare parent email works seamlessly with strict tenant data isolation — line 43.



## backend/scripts/multilingual-ai-and-notifications.test.cjs

- backend i18n message catalog supports en and am with matching keys and rejects om fallback to en — line 20.

- AI Guide enforces medical safety redirect and plain-language fallback in Amharic and English — line 37.

- Localized Amharic subscription reminder and billing email templates render without unreplaced placeholders — line 112.



## backend/scripts/native-report-flow.test.cjs

- native report draft survives validation, database save and parent/admin read with all care entries — line 20.



## backend/scripts/phase1-legacy-auth.test.cjs

- phase one legacy authentication closes public bypasses and revokes stale access at migration013 — line 124.



## backend/scripts/phase1-payments.test.cjs

- existing payment status remains readable by its parent — line 87.

- reading a payment still rejects another parent — line 93.

- mounted endpoints return unavailable instead of acknowledging a payment — line 99.



## backend/scripts/phase2-daycare-isolation.test.cjs

- phase two: daycare isolation and permission enforcement — line 137.



## backend/scripts/phase3-child-safety.test.cjs

- Phase 3: Child Profile Protection & Safety Record Integrity — line 159.



## backend/scripts/phase4-attendance-frontdesk.test.cjs

- Phase 4: Attendance, Front-Desk Shifts & Verified Pickup Transitions — line 153.



## backend/scripts/phase5-reports-health-metrics.test.cjs

- Phase 5: Daily Reporting, Health Observations & Metrics Reconciliation — line 156.



## backend/scripts/phase6-communication-audiences.test.cjs

- Phase 6 — Communication, Announcements, Alerts & Audiences (B12, F07, F13) — line 129.



## backend/scripts/platform-auth.test.cjs

- platform credential parsing rejects legacy/daycare namespaces and conflicting cookies — line 85.

- bootstrap input is explicit and rejects unsafe credential lengths — line 96.

- first platform owner bootstrap is serialized, audited and never overwrites existing accounts — line 107.

- owner bootstrap rolls back the account if mandatory audit persistence fails — line 135.

- platform HTTP authentication requires MFA, isolates its namespace and rechecks live status — line 149.



## backend/scripts/platform-support-and-daycare-profile.test.cjs

- daycare full profile details and platform support messages enforce runtime isolation and end-to-end inbox updates — line 8.



## backend/scripts/plus-analytics.test.cjs

- analytics validates real calendar dates, bounds ranges and keeps monetary comparisons exact — line 6.

- attendance groups actual recorded child-days across calendar weeks and months with clipped edges — line 16.

- Plus analytics reconcile actual periods, isolate tenants and record genuine occupancy changes — line 27.



## backend/scripts/plus-billing-automation.test.cjs

- billing fee calculations use exact cents, require positive fees and Addis Ababa calendar dates — line 7.

- Plus billing previews, concurrent invoice runs, reminders, opt-in, retries and isolation persist correctly — line 15.



## backend/scripts/plus-billing-preferences.test.cjs

- billing email preference is private to an active parent in the authenticated daycare and preserves other notification choices — line 5.



## backend/scripts/plus-package-access.test.cjs

- Plus capabilities are explicit, paid-period aware and cannot be added to Standard terms — line 7.

- Standard cannot create shop sales; existing orders retain audited cash settlement after downgrade — line 23.



## backend/scripts/plus-release-readiness.cjs

Operational/helper script. File topic: plus release readiness. Inspect its input/environment and target selection before execution.

Named operations: present (line 7); all (line 8); run (line 9).



## backend/scripts/plus-shop-refunds.test.cjs

- cash refund records preserve original receipts, isolate tenants and restore stock once — line 6.



## backend/scripts/plus-staff-scheduling.test.cjs

- weekly shifts use Addis Ababa time, bound overnight duration and detect conflicts — line 7.

- reviewed schedules, leave and substitutions preserve scoped duties and reject duplicate or cross-tenant changes — line 20.



## backend/scripts/plus-ui-acceptance-check.cjs

Operational/helper script. File topic: plus ui acceptance check. Inspect its input/environment and target selection before execution.

Named operations: run (line 4); request (line 9); expect (line 10).



## backend/scripts/plus-ui-acceptance-fixture.cjs

Operational/helper script. File topic: plus ui acceptance fixture. Inspect its input/environment and target selection before execution.

Named operations: run (line 20); replace (line 68); stop (line 93).



## backend/scripts/portal.test.cjs

- duty assignment rejects overlap, invalid duration and inactive staff — line 37.

- staff is limited to active shift scope and simultaneous check-in is serialized — line 43.

- checkout requires authorization and actual manual identity confirmation — line 48.

- concurrent pickups create one checkout, verification and audit record — line 59.

- snapshot forbids parents and does not expose password or biometric reference data — line 66.

- revocation and expired shifts immediately prevent desk operations — line 72.

- HTTP routes reject unauthenticated, parent and deactivated accounts — line 78.



## backend/scripts/production-hardening.test.cjs

- new passwords require eight characters without bcrypt UTF-8 truncation — line 10.

- cancellation authenticates the owner and cannot erase submitted money — line 18.

- only one instance can hold the database lease; release allows takeover — line 42.



## backend/scripts/profile-reliability.test.cjs

- Backend phase 1: security revisions and atomic profile saves — line 6.



## backend/scripts/provision-super-admin.cjs

Operational/helper script. File topic: provision super admin. Inspect its input/environment and target selection before execution.

Named operations: provisionSuperAdmin (line 9); main (line 47).



## backend/scripts/push-notifications.test.cjs

- push events are transactionally queued for intended guardians and never cross daycares — line 6.

- 059 adds health classification when 058 was already installed and is safe to reapply — line 103.

- in-app pickup notifications appear for linked parents and clear on read_pickup_id — line 116.

- 075 delivers pushes across health, attendance absent, alerts, events, care receipts, orders, multi-day due reminders, and respects billing preferences and tenant RLS — line 197.



## backend/scripts/realtime.test.cjs

- message invalidations never include message or health record contents — line 12.

- live events are authenticated, tenant-scoped and contain no message body — line 25.

- only relevant successful-write domains are considered for tenant refresh — line 86.

- a socket without valid authentication cannot subscribe — line 98.

- externalized realtime bus fans out pickup and message events across hubs and runCoordinatedJob locks workers — line 112.



## backend/scripts/seed_demo_accounts.js

Operational/helper script. File topic: seed demo accounts. Inspect its input/environment and target selection before execution.

Named operations: seed (line 6).



## backend/scripts/seed_parent_data.js

Operational/helper script. File topic: seed parent data. Inspect its input/environment and target selection before execution.

Named operations: seedParentData (line 6).



## backend/scripts/setup-runtime-roles.cjs

Operational/helper script. File topic: setup runtime roles. Inspect its input/environment and target selection before execution.

Named operations: identifier (line 15); setupRuntimeRoles (line 19); main (line 36).



## backend/scripts/shop-product-images.test.cjs

- create/update accept uploaded pictures, old web pictures and removal — line 8.

- create/update reject unsafe, malformed and excessive image values — line 15.

- product image persists through create, catalog reload, replacement and removal — line 22.



## backend/scripts/start-production.cjs

Operational/helper script. File topic: start production. Inspect its input/environment and target selection before execution.

Named operations: isTransientDbError (line 21); sleep (line 22); resolveIpv4Fallback (line 24); logDnsDiagnostics (line 44); applyResolvedHost (line 56); tryConnectSelectOne (line 67); waitForDatabase (line 79); runStepWithRetry (line 114); boot (line 126).



## backend/scripts/start.cjs

Operational/helper script. File topic: start. Inspect its input/environment and target selection before execution.



## backend/scripts/stop-plus-ui-acceptance.cjs

Operational/helper script. File topic: stop plus ui acceptance. Inspect its input/environment and target selection before execution.

Named operations: run (line 9).



## backend/scripts/subscription-access.test.cjs

- expired subscriptions block operational writes while preserving safety and reads — line 15.

- active and legacy subscriptions can write; expiry is evaluated at request time — line 27.



## backend/scripts/subscription-bank-switch.test.cjs

- bank adapter uses correct suffix fields, preserves case, and rejects unsafe receipt URLs — line 12.

- each bank requires complete matching evidence and CBE URLs must bind the returned reference — line 30.

- separate bank settings, immutable sessions, legacy review and reference reuse work in persisted records — line 48.

- SaaS verification preserves distinct modern CBE case while blocking exact and historical aliases before lookup — line 112.

- Telebirr remains configurable with a normalized phone and strict receipt matching — line 143.

- local name-and-amount matching still claims receipt aliases and prevents transaction reuse — line 173.



## backend/scripts/subscription-ledger-migration.test.cjs

- ledger migration refuses conflicting historical claims and preserves verified evidence — line 8.

- ledger migration refuses confirmed historical payments without a reference — line 34.

- legacy references are protected across formatting while modern CBE identifiers remain case sensitive — line 49.

- ambiguous normalized historical aliases abort migration instead of selecting a payment — line 104.



## backend/scripts/subscription-operations-integration.test.cjs

- numeric receipt references are extracted for independent verification — line 10.

- reminder queue and platform statistics use persisted subscription state — line 14.



## backend/scripts/subscription-overdue-restart.test.cjs

- overdue restart is bound to one tenant and stays restricted until payment — line 18.



## backend/scripts/subscription-paid-flow-integration.test.cjs

- paid signup, approval and verified renewal use durable isolated records — line 14.



## backend/scripts/subscription-payments-unit.test.cjs

- payment session secret is a high entropy bearer checked against its hash — line 8.

- preserves case sensitive CBE receipt tokens and URLs — line 15.

- only complete matching provider evidence can verify a payment — line 22.

- Veritas uses provider-specific endpoint and failed envelopes stay unverified — line 34.

- receipt OCR provides candidate references, never treats them as verified — line 43.

- reconciliation records evidence and does not process a transfer — line 65.

- reconciliation refuses payments on active applications — line 76.

- recovery sends the secret only to the stored email and does not return it to the operator — line 83.

- failed recovery email rolls back the secret rotation — line 95.

- payment sessions snapshot the operator-configured account and package terms — line 103.

- renewal recovery requires the original token and matching daycare — line 124.



## backend/scripts/subscription-reminders.test.cjs

- reminders are queued once per period (3-day warning + overdue alert) and sent to the current admin — line 6.

- delivery failure is retried and stale period is not sent — line 38.

- delivery failure marks reminder as failed when attempts reach cap — line 51.

- email worker is unavailable without complete SMTP settings — line 67.



## backend/scripts/subscription-runtime-roles.test.cjs

- restricted runtime roles enforce child capacity and record subscription payment reviews — line 8.



## backend/scripts/subscription-scheduled-changes.test.cjs

- next-period terms preserve paid access, bind verified money, and activate once with current capacity/status checks — line 9.



## backend/scripts/subscription-verification-match.test.cjs

- automatic verification requires trusted success, amount, receiver name, account, reference and date — line 6.

- name-and-amount testing is explicit, development-only and never accepts provider failure — line 23.

- modern CBE receiver/amount fields match without inventing missing status or currency — line 38.

- live verification excludes bank fees, enforces session timeframe, and reports explicit mismatch reasons + extracted data — line 51.



## backend/scripts/tenant-integrity-audit.cjs

Operational/helper script. File topic: tenant integrity audit. Inspect its input/environment and target selection before execution.



## backend/scripts/tenant-integrity.test.cjs

- Tenant relationship constraints reject direct SQL cross-tenant writes — line 6.



## backend/scripts/tenant-pool.test.cjs

- automatic transactions on one checked-out client cannot interleave — line 19.

- failed rollback destroys the pooled connection — line 32.

- context failure rolls back before returning the connection — line 38.

- open transactions and premature release destroy connections — line 45.

- work without tenant context explicitly clears both database settings — line 59.



## backend/scripts/ui-acceptance-fixture.cjs

Operational/helper script. File topic: ui acceptance fixture. Inspect its input/environment and target selection before execution.

Named operations: finish (line 173).



## backend/scripts/verify-backup.cjs

Operational/helper script. File topic: verify backup. Inspect its input/environment and target selection before execution.

Named operations: findBinary (line 20); runBackupVerification (line 66).



## backend/scripts/verify-email.cjs

Operational/helper script. File topic: verify email. Inspect its input/environment and target selection before execution.



## backend/scripts/veritas-client.test.cjs

- HTTP failures are classified before parsing HTML and never expose secrets — line 7.

- successful JSON needs explicit success; malformed responses remain unverified — line 16.

- client retains complete provider evidence and does not retry or follow redirects — line 26.

- timeouts and connection errors are distinct, safe failures — line 38.



## frontend/scripts/auth-session.test.cjs

- translateApiError maps 401 credential failures to invalidCredentials instead of session expired — line 51.

- translateApiError keeps session-expired 401 mapped to unauthorized — line 61.

- apiClient skips bearer token on login, avoids session expiry on credential 401, and caches native SecureStore reads — line 67.

- validatePasswordChange enforces current password, length, UTF-8 byte limit, difference, and match in en and am — line 150.

- installWakeupRetry retries 503 wakeup errors and GET network drops without retrying unsafe POST network drops — line 162.

- realtimeUrl converts https/http API URLs cleanly without mutating URL setters — line 188.

- translateApiError maps 503 wakeup errors and 429 rate-limit errors cleanly in en and am — line 198.



## frontend/scripts/biometric-serial.test.cjs

- clearing a slot sends only that slot and requires its exact acknowledgment — line 13.

- slot suggestions skip database and sensor occupancy without overwriting — line 30.

- multiple previously authorized ports require an explicit scanner selection — line 35.

- serial lines are buffered across chunks and multiple fast responses — line 47.

- timed out listeners do not consume the next response — line 54.

- disconnect immediately rejects a pending scanner operation — line 61.

- failed port cleanup is reported instead of claiming a clean disconnect — line 67.

- an immediate scanner response is not lost and enrollment must confirm the correct slot — line 72.

- malformed matches fail and connection loss is not reported as ready — line 81.

- unmatched, cancelled and sensor errors do not become successful scans — line 89.

- a port is ready only after the sensor responds to STATUS — line 98.

- scanner capacity limits enrollment and invalid capacity fails connection — line 114.

- disconnect releases the read stream before closing so the same port can reconnect — line 124.

- openPort recovers already-open ports and exposes clear diagnostics on busy COM errors — line 158.



## frontend/scripts/fingerprint-presentation.test.cjs

- scanner communication failures are distinguished from fingerprint quality — line 15.

- unauthorized pickup requests identify the session rather than the scanner — line 26.

- pickup offers existing-fingerprint recovery only for an unlinked slot — line 35.



## frontend/scripts/i18n-completeness.test.cjs

- en and am dictionaries have identical key structure with non-empty translations — line 70.

- Amharic dictionary uses genuine Ethiopic script and system excludes Oromic — line 96.

- Menbere font TTF assets and LanguageContext storage isolation exist on disk — line 107.

- i18n helpers localize statuses, ETB currency, dates, and API errors for en and am — line 129.



## frontend/scripts/image-upload.test.cjs

- local images are resized and encoded; transparency uses WebP — line 30.

- small pictures are not enlarged and narrow images retain nonzero dimensions — line 37.

- unsupported, empty and oversized files are rejected before decoding — line 43.

- read, decode, dimensions and canvas failures never return unprocessed content — line 50.

- PDF acceptance remains restricted to document fields — line 55.



## frontend/scripts/payment-session.test.cjs

- only unpaid pending sessions offer visitor cancellation — line 4.



## frontend/scripts/pickup-ui.browser.cjs

Operational/helper script. File topic: pickup ui.browser. Inspect its input/environment and target selection before execution.

Named operations: add (line 6); transpile (line 22); main (line 29); mount (line 33).



# Appendix F. Configuration names and snapshot scope

The following names are read in the inspected source. Values are deliberately omitted. A variable can select behavior, configure a provider, define a limit or support a test. A name appearing here does not prove it is set or enabled on any deployment. Production should keep credentials private. Chapter 32 explains the primary setup variables; feature chapters identify conditional behavior.

| Variable name | Example source |
| --- | --- |
| ANDROID_APK_URL | backend/src/middleware/frontend.js |
| APK_DOWNLOAD_URL | backend/src/middleware/frontend.js |
| BILLING_AUTOMATION_EMAIL_ENABLED | backend/src/modules/billing-automation/routes.js (and 1 more files) |
| BILLING_AUTOMATION_ENABLED | backend/src/modules/billing-automation/routes.js (and 1 more files) |
| ENABLE_DEMO_PAYMENTS | backend/src/modules/payments/payments.service.js |
| EXPO_ACCESS_TOKEN | backend/src/modules/notifications/push-worker.js |
| EXPO_PUBLIC_API_URL | frontend/src/utils/host.ts |
| EXPO_PUBLIC_EAS_PROJECT_ID | frontend/src/notifications/notificationService.native.ts |
| EXPO_PUBLIC_LAN_HOST | frontend/src/utils/host.ts |
| FRONTEND_DIST | backend/src/app.js |
| FRONTEND_URL | backend/src/app.js (and 2 more files) |
| JWT_EXPIRES_IN | backend/src/modules/auth/auth.service.js |
| JWT_SECRET | backend/src/middleware/auth.js (and 5 more files) |
| LOG_TO_FILE | backend/src/config/logger.js |
| MULTI_INSTANCE_ENABLED | backend/server.js |
| NODE_ENV | backend/server.js (and 10 more files) |
| NVIDIA_API_KEY | backend/src/modules/ai-guide/ai-guide.service.js (and 1 more files) |
| NVIDIA_BASE_URL | backend/src/modules/ai-guide/provider.js |
| NVIDIA_FALLBACK_MODEL | backend/src/modules/ai-guide/provider.js |
| NVIDIA_MODEL | backend/src/modules/ai-guide/provider.js |
| PORT | backend/server.js |
| SUBSCRIPTION_NAME_AMOUNT_TEST_MODE | backend/server.js (and 2 more files) |
| SUBSCRIPTION_OCR_COMMAND | backend/src/modules/saas/subscription-payments.ocr.js |
| SUBSCRIPTION_REMINDERS_ENABLED | backend/server.js |
| TRUST_PROXY_HOPS | backend/src/app.js |
| VERITAS_API_KEY | backend/src/modules/saas/veritas-client.js |
| VERITAS_API_URL | backend/src/modules/saas/veritas-client.js |



## Inventory boundaries

The generated snapshot inventory covers 524 code files under backend/src, frontend/src, backend/scripts, frontend/scripts and hardware, plus backend/server.js and frontend/App.tsx. It detects 248 static HTTP route call declarations and 80 migration files. These are source-inventory counts, not a number of verified live endpoints or applied migrations.

Supporting deployment files and project documentation were also inspected for the explanations. node_modules, build output, screenshots of private records, .env values, secret credentials and third-party internals are excluded. The guide is frozen to this snapshot; later code edits require regeneration and review. It cannot guarantee that every possible runtime branch has been executed or every defect discovered.

## Corrections to older project descriptions

| Older/generalized description | Current explanation |
| --- | --- |
| One report per child per day | One report per child/date/session; midday and end_of_day. |
| Completed live Chapa checkout | Direct gateway initiation/webhook deliberately unavailable; receipt and cash flows are separate. |
| Fingerprint alone proves identity | Browser-reported slot plus staff photo confirmation; standalone trusted verification unavailable. |
| Parent belongs to only one daycare | Separate verified parent workspaces can be switched with appropriate proof. |
| Every new center automatically gets a trial | Current paid onboarding and accepted terms must be inspected; legacy trial support is not a universal new-center promise. |
| Platform operator can enter all private records | Private daycare APIs require a daycare account and reject impersonation. |
| Every migration can safely be rolled back | Some rollback paths are intentionally restricted or data-dependent. |
| Passing tests prove real user acceptance | User acceptance requires actual participants/tasks/results; it remains unverified in the supplied corrected report. |
| Push sent means parent read it | Queue, provider ticket, provider receipt and user read state are different. |
| Export is a complete restore backup | Selected daycare export differs from a PostgreSQL backup/restore process. |
| Global broadcast is persisted for all replicas | Current broadcast state is process-local. |
| AI fallback means the whole app is offline-capable | Prepared guidance still requires a reachable backend. |



# Final practice: 10 likely examiner questions and answers

These are preparation questions inferred from the project's scope and the supplied marking rubric. They are not a prediction of a particular examiner's wording. Practise the short spoken answer first, then use the explanation to understand it. Replace statements about your personal contribution or user study with your team's actual facts.

## Question 1. What problem does Ankelba solve, and what is your contribution?

Short spoken answer: “Ankelba organizes daycare information that would otherwise be spread across paper records and informal messages. It connects staff and parents through attendance, daily reports, health observations, communication and controlled pickup. Our contribution is the integrated workflow, interfaces, access control, database design and supporting services, with additional billing, store and platform-management features.”

Explanation: A problem statement should identify the affected people and the operational difficulty. A parent wants reliable child information; staff need consistent records; administrators need oversight. Explain which needs were actually established through your evidence. The current corrected report does not substantiate a completed user-acceptance trial, so do not claim measured satisfaction or time savings without a real record.

Original work versus integration: The team built the application logic and integration boundaries. PostgreSQL provides database machinery, React/Expo provide UI infrastructure, the sensor/library performs fingerprint matching and an external provider generates AI text. Integrating those responsibly is a contribution; claiming to have invented them is not.

Demonstration evidence: Show registration → attendance → report → parent view → pickup as one connected workflow. Then show the matching source modules or test evidence if asked.

## Question 2. What does multi-tenant SaaS mean, and how does your system separate daycares?

Short spoken answer: “SaaS means Software as a Service. Multi-tenant means multiple daycare organizations use the same application while their records remain separated. Each verified account has a daycare context, operational records carry daycare ownership, and our backend and PostgreSQL security rules enforce that context. We also check parent-child and caregiver relationships inside each daycare.”

Explanation: Think of one building with separate apartments. Sharing the building does not make every apartment accessible with one key. daycare_id identifies the organization, authentication supplies the trusted context, and the tenant database pool establishes that context for queries. Row-level security restricts database rows under the runtime role.

Important follow-up: Tenant isolation alone does not prevent one parent seeing another family's records inside the same center. That needs guardian-link and object-authorization checks. Platform control queries have different privileges and must be governed separately. Do not say that a frontend filter is the security boundary.

Demonstration evidence: Use two tenant accounts and two parent accounts in the same tenant to show both kinds of denied access. Refer to middleware/auth.js, db/tenant-pool.js and the relevant child/report service.

## Question 3. Explain what happens when a caregiver submits a daily report.

Short spoken answer: “The frontend gathers the selected child, date, session, meals, activities and notes. It sends them to the API with the user's session. The backend validates input and checks that the caregiver is assigned to that child in the same daycare. It saves the report header and detail rows in a transaction, then returns the result. The linked parent can retrieve it, and notification/refresh work helps make it visible.”

Explanation: Frontend means the visible form. API means the communication contract. Validation checks the shape of values. Authorization checks permission. A transaction makes related writes succeed together or roll back. The database uniqueness rule is child + date + session, allowing a midday and an end-of-day report but rejecting a duplicate in the same session.

Important follow-up: A meal plan announcement is not proof of what a child ate. A report meal is the child's recorded consumption/observation. Photo fields exist for meals, activities, sleep and the overall report, and require the relevant migrated schema.

Demonstration evidence: Submit a valid report, retrieve it as the linked parent and attempt the duplicate session or unauthorized-child case. Refer to reports.validator.js and reports.service.js.

## Question 4. Why did you choose this architecture and technology stack?

Short spoken answer: “We use React/React Native with Expo for the user interfaces, Express on Node.js for the API and PostgreSQL for related records and transactions. The backend is modular, so authentication, reports, payments and other responsibilities are organized separately while remaining in one application. This fits a project with tightly related daycare records and shared workflows.”

Explanation: A modular monolith is one deployable backend organized into internal modules. It is easier to coordinate a transaction across child, guardian and attendance records than if each were an independent service. PostgreSQL supports relationships, constraints, transactions and row-level security. TypeScript helps detect certain frontend mistakes before runtime.

Tradeoff: One process shares resources; heavy OCR and provider failures need bounds and isolation. Scaling to many instances requires more than changing a replica count because some state and limits are process-local. React/Expo sharing also does not mean every web-only feature works on every phone: Web Serial scanner use is a browser-specific workflow.

Demonstration evidence: Draw client → API → service → database, plus workers and external providers. Explain one request without naming every library.

## Question 5. How do you protect child pickup, and is fingerprint verification complete?

Short spoken answer: “Checkout checks current staff permission, child attendance state and an approved guardian. The manual path requires explicit identity/ID confirmation and a note. The fingerprint-assisted path uses the reported slot to find a candidate and still requires staff confirmation against the registered photo. We do not claim that the server independently authenticates a fresh fingerprint scan.”

Explanation: The sensor can match a stored template, but the server receives a browser claim. That claim could be forged without an authenticated device path. The service therefore checks authorization and requires staff photo confirmation. It also rejects stale photo revisions, ambiguous slots, revoked guardians and invalid attendance transitions. Checkout and its evidence are committed together.

Important follow-up: The standalone biometric verification service remains unavailable pending a trusted scanner provider. A future bridge needs device credentials, a fresh challenge bound to the pickup and one-use verification. A numeric match score or an audit log alone does not create that trust.

Demonstration evidence: Show the current photo/manual workflow, a rejected unauthorized guardian and duplicate checkout. State clearly whether the physical sensor was actually tested in your demonstration.

## Question 6. How do payments work, and how do you prevent fake or duplicate payments?

Short spoken answer: “We separate parent-to-daycare payments from daycare-to-platform subscriptions. The server freezes the expected target, amount and receiving details. Receipt extraction finds a reference; verification checks the evidence against those expectations. Reference claims and transaction checks prevent counting the same transfer twice. If verification succeeds but the target changed, the record goes to reconciliation instead of being applied incorrectly.”

Explanation: OCR only reads an image. It does not prove authenticity. Evidence comparison checks the supported transaction status, amount, currency, receiver, reference and timing; the daycare flow checks payer identity too. Request versions and locks prevent concurrent changes from being ignored. Review requires explicit evidence and an accountable decision.

Important follow-up: Direct online gateway initiation/webhooks are currently unavailable. Cash records and receipt-based verification are separate paths. Demo payments are development-only and labeled as simulated. Recording a refund or resolution does not cause the application to transfer money.

Demonstration evidence: Show valid payment application once, a reused reference rejection and a pending/review state. Explain why “do not pay again; review existing evidence” is appropriate after uncertainty.

## Question 7. What happens when two people act at the same time or a request is retried?

Short spoken answer: “We use transactions, row/advisory locks, unique constraints, version checks and idempotency keys according to the workflow. Locks coordinate current changes, versions reject stale forms and idempotency keys let the server return an earlier result instead of creating the same order or action again.”

Explanation: Two administrators can open the same event. The first saves; the second's version is stale and is rejected. Two checkout requests cannot both transition the same child from checked in to checked out. An order retry with the same request key should return the original order rather than reduce stock twice. A reused key with different content is rejected.

Important follow-up: These mechanisms solve different problems. A transaction does not make a physical sensor write atomic with a database save. Idempotency works only for implemented paths and correctly reused keys. A frontend-disabled button does not eliminate server races.

Demonstration evidence: Use the duplicate order, stale edit, concurrent pickup or scheduling preview tests. Explain the old state, attempted change and rejected conflict.

## Question 8. How does the AI guide work, and what are its limitations?

Short spoken answer: “The backend checks the parent's session and child linkage, applies a rule-based safety classifier and either redirects the question or calls the configured AI provider. Consent controls whether limited structured child context is included. Provider timeouts or unusable responses lead to clearly labeled prepared guidance. We did not train the language model, and the guide is not a medical service.”

Explanation: The provider receives the question and permitted recent conversation history. Structured context is minimized to age/allergy/diet information when consent allows it; child names/IDs are excluded from that constructed context. Free-text questions can still contain personal information, so minimization is not a guarantee that every prompt is anonymous.

Important follow-up: Provider fallback is not full offline mode. If the app cannot reach the backend, prepared guidance on that backend is also unreachable. Safety patterns and output checks have limits and are not clinical validation.

Demonstration evidence: Show a normal response, a safety redirect and a provider-unavailable fallback with different source labels. Refer to provider.js, safety-classifier.js and ai-guide.service.js.

## Question 9. What happens in the background after the user saves something?

Short spoken answer: “The main request validates and saves the record. Separate workers process email, push delivery, due-bill reminders, automatic invoicing and scheduled subscription changes. Realtime events tell authorized clients to refresh. Jobs use stored state, coordination and retries so a temporary provider failure does not have to erase the saved business record.”

Explanation: A queue is pending work; a worker processes it; a lease reserves it temporarily. Email runs on a five-second source interval when configured, push on ten seconds, scheduled package changes on one minute and billing/reminder checks on fifteen-minute intervals. These are polling schedules, not delivery guarantees.

Important follow-up: A saved message, queued push, accepted provider ticket and parent reading the message are different states. Realtime events can be missed during disconnects, so clients reload database state when reconnecting. The database is the durable history, not the socket event stream.

Demonstration evidence: Trace one saved report/message to its queue and authorized recipient, and show the relevant status/error path without exposing secrets or private records.

## Question 10. How do you know the system works, and what remains unfinished?

Short spoken answer: “We use unit, integration and selected UI tests for the implemented workflows, including negative authorization and duplicate-action cases. The recent frontend run passed 34 tests and the TypeScript check passed. That does not prove the whole deployed system, every provider or the physical scanner. We separate executed evidence from source inspection and openly identify remaining hardware, provider and user-evaluation work.”

Explanation: A meaningful test states a requirement, inputs, expected result and observed result. Link requirements to exact assertions and saved run artifacts. Historical backend logs are useful when labeled with their run context, but do not claim they were rerun today. A test using synthetic records or mocked provider responses must be identified as such.

Remaining preparation: Synchronize the final academic report with the current code, establish a submission snapshot, execute the intended demo paths, verify the actual device/provider configuration and record any genuine daycare evaluation. The corrected report currently leaves user acceptance unverified. Each team member must also demonstrate personal understanding; automated tests cannot establish oral competence.

Closing answer to practise: “We can explain the implemented system and its evidence. Where something is conditional or incomplete, we state the exact boundary and the next validation needed. We do not claim more than our implementation and results support.”
